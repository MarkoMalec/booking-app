import { advanceGaze, createBlink, damp } from "./sloth-motion";
import { createSlothRenderer } from "./sloth-renderer";
import { createVideoFrameScrubber } from "./video-frame-scrubber";

const directions = [
  "up",
  "up-right",
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
];
const turn = Math.PI * 2;

interface TrackingOptions {
  section: HTMLElement;
  frame: HTMLElement;
  canvas: HTMLCanvasElement | null;
  poster: HTMLImageElement | null;
  video: HTMLVideoElement | null;
  frameCount: number;
  frameRate: number;
  headFraction: number;
  tilt: boolean;
}

export function trackSloth({
  section,
  frame,
  canvas,
  poster,
  video,
  frameCount,
  frameRate,
  headFraction,
  tilt,
}: TrackingOptions) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(any-pointer: fine)");
  const phone = window.matchMedia("(max-width: 639px)");
  const scrubber =
    video && createVideoFrameScrubber(video, frameRate, frameCount);
  let renderer: ReturnType<typeof createSlothRenderer> | undefined;
  let visible = false;
  let lost = false;
  let pointer: { x: number; y: number } | null = null;
  let origin: { beta: number; gamma: number } | null = null;
  let inside = false;
  let blink = createBlink();
  let lean = 0,
    lift = 0,
    leanSpeed = 0,
    liftSpeed = 0;
  let targetX = 0,
    targetY = 0;
  function posture(x: number, y: number) {
    targetX = Math.tanh(x);
    targetY = Math.tanh(y);
  }
  let dirty = false;
  let angle = 0,
    target = 0,
    velocity = 0;
  let raf = 0,
    previous = 0,
    resizeTimer = 0,
    releaseTimer = 0;

  function active() {
    return visible && !document.hidden && !reduced.matches && !lost;
  }

  function start() {
    if (!active()) return;
    if (canvas && poster && !renderer && (pointer || fine.matches || tilt)) {
      renderer = createSlothRenderer(canvas, poster);
      renderer.draw(angle, lean, lift, leanSpeed / 8);
    }
  }

  function schedule() {
    if (!raf && active()) raf = requestAnimationFrame(tick);
  }

  function aim(next: number, resting = false) {
    target = next;
    const label = resting
      ? "center"
      : directions[(Math.round((next * 8) / turn) + 8) % 8]!;
    if (
      frame.parentElement &&
      frame.parentElement.dataset.direction !== label
    ) {
      frame.parentElement.dataset.direction = label;
    }
  }

  function readPointer() {
    if (!pointer) return;
    const bounds = section.getBoundingClientRect();
    const { x, y } = pointer;
    if (
      y < Math.min(bounds.top, 0) ||
      y > Math.max(bounds.bottom, window.innerHeight) ||
      x < bounds.left ||
      x > bounds.right
    ) {
      leave();
      return;
    }
    const rect = frame.getBoundingClientRect();
    const dx = x - rect.left - rect.width / 2;
    const dy = y - rect.top - rect.height * headFraction;
    // Hold gaze near the eyes, with hysteresis so a one-pixel wiggle can't flip it.
    const radius = Math.max(16, rect.height * 0.044);
    inside = Math.hypot(dx, dy) < radius * (inside ? 1.35 : 1);
    posture(dx / (rect.height * 0.48), dy / (rect.height * 0.36));
    if (!inside) aim(Math.atan2(dx, -dy));
    else {
      velocity = 0;
      aim(angle, true);
    }
  }

  function tick(now: number) {
    if (dirty) readPointer();
    dirty = false;
    raf = 0;
    const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 1 / 60;
    const step = advanceGaze(angle, velocity, target, dt);
    angle = step.angle;
    velocity = step.velocity;
    // A second, slower response lets the sloth transfer its weight after
    // turning its head. Preserve momentum when the pointer reverses direction.
    const horizontal = damp(lean - targetX, leanSpeed, dt, 12);
    const vertical = damp(lift - targetY, liftSpeed, dt, 14);
    lean = targetX + horizontal.offset;
    lift = targetY + vertical.offset;
    leanSpeed = horizontal.velocity;
    liftSpeed = vertical.velocity;
    const lids = blink(angle, now);
    renderer?.draw(angle, lean, lift, leanSpeed / 8, lids.amount);
    scrubber?.seek(Math.round((angle * frameCount) / turn));
    const settled =
      !lids.active && step.settled && horizontal.settled && vertical.settled;
    previous = settled ? 0 : now;
    if (!settled) schedule();
  }

  function move(event: PointerEvent) {
    if (!active() || event.pointerType === "touch" || !event.isPrimary) return;
    pointer = { x: event.clientX, y: event.clientY };
    dirty = true;
    start();
    schedule();
  }
  function leave() {
    posture(0, 0);
    pointer = null;
    inside = false;
    aim(0, true);
    schedule();
  }
  function scroll() {
    if (pointer) {
      dirty = true;
      schedule();
    }
  }

  function recalibrate() {
    origin = null;
    leave();
  }
  function orient({ beta, gamma }: DeviceOrientationEvent) {
    if (!active() || !phone.matches || beta === null || gamma === null) return;
    origin ??= { beta, gamma };
    const x = Math.max(-1, Math.min(1, (gamma - origin.gamma) / 24));
    const y = Math.max(-1, Math.min(1, (beta - origin.beta) / 20));
    if (Math.hypot(x, y) < 0.1) {
      if (target !== 0) leave();
      return;
    }
    const rotation = ((window.screen.orientation?.angle ?? 0) * Math.PI) / 180;
    posture(
      x * Math.cos(rotation) + y * Math.sin(rotation),
      y * Math.cos(rotation) - x * Math.sin(rotation),
    );
    aim(Math.atan2(x, -y) - rotation);
    schedule();
  }

  function release() {
    renderer?.dispose();
    renderer = undefined;
  }
  function sync() {
    window.clearTimeout(releaseTimer);
    if (active()) {
      start();
      return;
    }
    cancelAnimationFrame(raf);
    raf = previous = angle = velocity = 0;
    lean = lift = leanSpeed = liftSpeed = 0;
    blink = createBlink();
    recalibrate();
    scrubber?.cancel();
    if (!lost) renderer?.draw(0, 0, 0, 0, 0);
    if (reduced.matches || lost) release();
    // Retain poses on short scrolls, free the full texture set on longer absences.
    else if (renderer) releaseTimer = window.setTimeout(release, 15000);
  }
  function resize() {
    scroll();
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!canvas || !renderer || !active()) return;
      const desired = Math.min(
        1280,
        canvas.getBoundingClientRect().width * window.devicePixelRatio,
      );
      if (desired > canvas.width + 2 || desired < canvas.width * 0.85) {
        release();
        start();
      }
    }, 180);
  }
  function contextLost(event: Event) {
    event.preventDefault();
    lost = true;
    sync();
  }
  function contextRestored() {
    lost = false;
    sync();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    sync();
  });
  observer.observe(section);
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  window.addEventListener("pointermove", move, { ...options, capture: true });
  document.documentElement.addEventListener("pointerleave", leave, options);
  window.addEventListener("blur", leave, options);
  window.addEventListener("scroll", scroll, options);
  window.addEventListener("resize", resize, options);
  document.addEventListener("visibilitychange", sync, options);
  reduced.addEventListener("change", sync, options);
  fine.addEventListener("change", sync, options);
  canvas?.addEventListener("webglcontextlost", contextLost, {
    signal: controller.signal,
  });
  canvas?.addEventListener("webglcontextrestored", contextRestored, options);
  if (tilt) {
    window.addEventListener("deviceorientation", orient, options);
    window.addEventListener("orientationchange", recalibrate, options);
  }
  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(raf);
    window.clearTimeout(resizeTimer);
    window.clearTimeout(releaseTimer);
    scrubber?.dispose();
    release();
  };
}
