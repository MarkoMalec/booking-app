"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarCheck, LogIn } from "lucide-react";
import { gsap } from "gsap";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

const FRAME_RATE = 24;
const LOOP_DURATION = 180 / FRAME_RATE;
const SOURCE_WIDTH = 1920;
const SOURCE_HEIGHT = 1080;
const SLOTH_HEAD_Y = 250;
const FULL_TURN = Math.PI * 2;

const directionNames = [
  "up",
  "up-right",
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
] as const;

type Direction = (typeof directionNames)[number] | "center";
type MotionStatus =
  | "idle"
  | "requesting"
  | "active"
  | "denied"
  | "unsupported";

type PermissionCapableDeviceOrientationEvent =
  typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<PermissionState>;
  };

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function wrapPlayhead(time: number) {
  return ((time % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
}

function normalizeAngle(angle: number) {
  return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

function getDirectionName(angle: number): Direction {
  const index =
    Math.round((normalizeAngle(angle) / FULL_TURN) * directionNames.length) %
    directionNames.length;

  return directionNames[index] ?? "up";
}

type SlothHeroProps = {
  bookingHref: string;
};

export function SlothHero({ bookingHref }: SlothHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef<number | null>(null);
  const motionFrameRef = useRef<number | null>(null);
  const motionOriginRef = useRef<{ beta: number; gamma: number } | null>(null);
  const motionVectorRef = useRef({ x: 0, y: 0 });
  const playheadRef = useRef({ time: 0 });
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const isVideoReadyRef = useRef(false);
  const isCenteredRef = useRef(true);
  const directionRef = useRef<Direction>("center");
  const [isCentered, setIsCentered] = useState(true);
  const [isTracking, setIsTracking] = useState(false);
  const [direction, setDirection] = useState<Direction>("center");
  const [motionStatus, setMotionStatus] = useState<MotionStatus>("idle");

  const setCentered = useCallback((centered: boolean) => {
    if (isCenteredRef.current === centered) return;
    isCenteredRef.current = centered;
    setIsCentered(centered);
  }, []);

  const setCurrentDirection = useCallback((nextDirection: Direction) => {
    if (directionRef.current === nextDirection) return;
    directionRef.current = nextDirection;
    setDirection(nextDirection);
  }, []);

  const animateToAngle = useCallback((angle: number) => {
    const video = videoRef.current;
    if (!video || !isVideoReadyRef.current) return;

    const targetTime = (normalizeAngle(angle) / FULL_TURN) * LOOP_DURATION;
    const currentTime = playheadRef.current.time;
    const wrappedCurrentTime = wrapPlayhead(currentTime);
    let distance = targetTime - wrappedCurrentTime;

    // The directional clip is a true loop. Keeping the playhead unwrapped lets
    // it cross the up-left/up seam without ever touching the center pose.
    if (distance > LOOP_DURATION / 2) distance -= LOOP_DURATION;
    if (distance < -LOOP_DURATION / 2) distance += LOOP_DURATION;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    tweenRef.current?.kill();
    tweenRef.current = gsap.to(playheadRef.current, {
      time: currentTime + distance,
      duration: prefersReducedMotion
        ? 0
        : Math.min(0.72, Math.max(0.2, Math.abs(distance) * 0.16)),
      ease: "power2.out",
      overwrite: true,
      onUpdate: () => {
        const wrappedTime = wrapPlayhead(playheadRef.current.time);
        const frameTime = Math.min(
          LOOP_DURATION - 1 / FRAME_RATE,
          Math.round(wrappedTime * FRAME_RATE) / FRAME_RATE,
        );

        if (Math.abs(video.currentTime - frameTime) > 0.01) {
          video.currentTime = frameTime;
        }
      },
    });
  }, []);

  const readPointer = useCallback(() => {
    frameRef.current = null;

    const hero = heroRef.current;
    const video = videoRef.current;
    if (!hero || !video) return;

    const heroRect = hero.getBoundingClientRect();
    const videoRect = video.getBoundingClientRect();
    const coverScale = Math.max(
      videoRect.width / SOURCE_WIDTH,
      videoRect.height / SOURCE_HEIGHT,
    );
    const renderedHeight = SOURCE_HEIGHT * coverScale;
    const imageOffsetY = (videoRect.height - renderedHeight) / 2;
    const originX = videoRect.left + videoRect.width / 2;
    const originY = videoRect.top + imageOffsetY + SLOTH_HEAD_Y * coverScale;
    const deltaX = pointerRef.current.x - originX;
    const deltaY = pointerRef.current.y - originY;
    const deadZone = Math.max(
      44,
      Math.min(videoRect.width, videoRect.height) * 0.065,
    );

    hero.style.setProperty(
      "--cursor-x",
      `${pointerRef.current.x - heroRect.left}px`,
    );
    hero.style.setProperty(
      "--cursor-y",
      `${pointerRef.current.y - heroRect.top}px`,
    );

    if (Math.hypot(deltaX, deltaY) < deadZone) {
      setCentered(true);
      setCurrentDirection("center");
      return;
    }

    // atan2(x, -y) makes up 0°, then increases clockwise with screen coords.
    const angle = normalizeAngle(Math.atan2(deltaX, -deltaY));
    setCentered(false);
    setCurrentDirection(getDirectionName(angle));
    animateToAngle(angle);
  }, [animateToAngle, setCentered, setCurrentDirection]);

  const readMotion = useCallback(() => {
    motionFrameRef.current = null;

    const { x, y } = motionVectorRef.current;
    if (Math.hypot(x, y) < 0.08) {
      setCentered(true);
      setCurrentDirection("center");
      return;
    }

    // Uses the same clockwise screen-space angle as cursor tracking.
    const angle = normalizeAngle(Math.atan2(x, -y));
    setCentered(false);
    setCurrentDirection(getDirectionName(angle));
    animateToAngle(angle);
  }, [animateToAngle, setCentered, setCurrentDirection]);

  const handleDeviceOrientation = useCallback(
    (event: DeviceOrientationEvent) => {
      if (
        !window.matchMedia("(max-width: 639px)").matches ||
        event.beta === null ||
        event.gamma === null
      ) {
        return;
      }

      if (!motionOriginRef.current) {
        motionOriginRef.current = {
          beta: event.beta,
          gamma: event.gamma,
        };
        motionVectorRef.current = { x: 0, y: 0 };
        setIsTracking(true);
        return;
      }

      const origin = motionOriginRef.current;
      const naturalX = clamp((event.gamma - origin.gamma) / 24, -1, 1);
      const naturalY = clamp((event.beta - origin.beta) / 20, -1, 1);
      const screenAngle = window.screen.orientation?.angle ?? 0;
      const screenRadians = (screenAngle * Math.PI) / 180;

      // Rotate the sensor vector into the current screen orientation so the
      // tracking remains intuitive if the phone is turned to landscape.
      const screenX =
        naturalX * Math.cos(screenRadians) +
        naturalY * Math.sin(screenRadians);
      const screenY =
        -naturalX * Math.sin(screenRadians) +
        naturalY * Math.cos(screenRadians);
      const previous = motionVectorRef.current;

      // Low-pass filtering removes sensor chatter without making the head feel
      // disconnected from the device movement.
      motionVectorRef.current = {
        x: previous.x + (screenX - previous.x) * 0.18,
        y: previous.y + (screenY - previous.y) * 0.18,
      };
      setIsTracking(true);

      if (motionFrameRef.current === null) {
        motionFrameRef.current = requestAnimationFrame(readMotion);
      }
    },
    [readMotion],
  );

  const resetMotionCenter = useCallback(() => {
    motionOriginRef.current = null;
    motionVectorRef.current = { x: 0, y: 0 };
    setCentered(true);
    setCurrentDirection("center");
  }, [setCentered, setCurrentDirection]);

  const enableMotionTracking = async () => {
    if (motionStatus === "active") {
      resetMotionCenter();
      return;
    }

    if (!("DeviceOrientationEvent" in window) || !window.isSecureContext) {
      setMotionStatus("unsupported");
      return;
    }

    setMotionStatus("requesting");

    try {
      const OrientationEvent = DeviceOrientationEvent as
        PermissionCapableDeviceOrientationEvent;
      const permission = OrientationEvent.requestPermission
        ? await OrientationEvent.requestPermission()
        : "granted";

      if (permission !== "granted") {
        setMotionStatus("denied");
        return;
      }

      resetMotionCenter();
      setMotionStatus("active");
    } catch {
      setMotionStatus("denied");
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;

    pointerRef.current = { x: event.clientX, y: event.clientY };
    setIsTracking(true);

    if (frameRef.current === null) {
      frameRef.current = requestAnimationFrame(readPointer);
    }
  };

  const handlePointerLeave = () => {
    setCentered(true);
    setCurrentDirection("center");
    setIsTracking(false);
    tweenRef.current?.kill();
  };

  const handleVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video || isVideoReadyRef.current) return;

    isVideoReadyRef.current = true;
    video.currentTime = 0;
    playheadRef.current.time = 0;
  }, []);

  useEffect(() => {
    const video = videoRef.current;

    video?.addEventListener("loadedmetadata", handleVideoReady);
    if (video && video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      handleVideoReady();
    }

    return () => {
      video?.removeEventListener("loadedmetadata", handleVideoReady);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
      }
      tweenRef.current?.kill();
    };
  }, [handleVideoReady]);

  useEffect(() => {
    if (motionStatus !== "active") return;

    const recalibrate = () => resetMotionCenter();

    window.addEventListener("deviceorientation", handleDeviceOrientation);
    window.addEventListener("orientationchange", recalibrate);

    return () => {
      window.removeEventListener("deviceorientation", handleDeviceOrientation);
      window.removeEventListener("orientationchange", recalibrate);
    };
  }, [handleDeviceOrientation, motionStatus, resetMotionCenter]);

  return (
    <section
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative isolate min-h-[820px] overflow-hidden text-[#183126] [--cursor-x:75%] [--cursor-y:35%] lg:min-h-svh"
    >
      <div
        role="img"
        aria-label="Sloth character that smoothly follows the cursor"
        data-direction={direction}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <video
          ref={videoRef}
          src="/assets/videos/sloth-cursor-loop-fullhd.mp4"
          muted
          playsInline
          preload="auto"
          tabIndex={-1}
          aria-hidden="true"
          className="-bottom-24 absolute left-1/2 h-[100%] h-auto w-[180%] max-w-none -translate-x-1/2 select-none sm:inset-0 sm:h-full sm:w-full sm:max-w-full sm:translate-x-0 sm:scale-[0.8] sm:object-cover sm:object-center"
        />
        <Image
          src="/assets/sloth-poses/center-newer.jpg"
          alt=""
          width={SOURCE_WIDTH}
          height={SOURCE_HEIGHT}
          priority
          sizes="(max-width: 639px) 180vw, 100vw"
          aria-hidden="true"
          className={`-bottom-24 absolute left-1/2 h-auto w-[180%] max-w-none -translate-x-1/2 select-none transition-opacity duration-300 ease-out motion-reduce:duration-0 sm:inset-0 sm:h-full sm:w-full sm:max-w-full sm:translate-x-0 sm:object-cover sm:object-center ${isCentered ? "opacity-0" : "opacity-0"}`}
        />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f3ecdd] via-[#f3ecdd]/20 to-transparent sm:hidden"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden [background:linear-gradient(90deg,rgba(243,236,221,0.98)_0%,rgba(243,236,221,0.88)_25%,rgba(243,236,221,0.28)_42%,rgba(243,236,221,0)_58%)] sm:block"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 [background:radial-gradient(360px_circle_at_var(--cursor-x)_var(--cursor-y),rgba(255,255,255,0.36),transparent_72%)] motion-reduce:hidden ${isTracking ? "lg:opacity-100" : ""}`}
      />

      <nav className="relative z-20 mx-auto flex w-full max-w-[1600px] items-center justify-between px-6 py-6 sm:px-10 lg:px-14">
        <Link
          href="/"
          aria-label="Booking početna stranica"
          className="text-xl font-semibold tracking-[-0.04em]"
        >
          sloth<span className="text-[#d86f3d]">.</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/prijava"
            className="hidden items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/50 sm:flex"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Prijava
          </Link>
          <Link
            href={bookingHref}
            className="rounded-full bg-[#183126] px-5 py-2.5 text-sm font-medium text-white transition-transform hover:-translate-y-0.5"
          >
            Rezerviraj termin
          </Link>
        </div>
      </nav>

      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] px-6 pb-16 pt-12 sm:min-h-[680px] sm:items-center sm:px-10 sm:pb-28 sm:pt-4 lg:px-14">
        <div className="max-w-xl sm:max-w-[34rem]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#183126]/10 bg-white/55 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d86f3d] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d86f3d]" />
            </span>
            Rezervacije bez stresa
          </div>

          <h1 className="max-w-[9ch] text-balance text-[clamp(3.4rem,6.3vw,6.75rem)] font-semibold leading-[0.88] tracking-[-0.07em]">
            Vaš raspored,
            <span className="mt-2 block font-normal italic text-[#d86f3d]">
              bez žurbe.
            </span>
          </h1>

          <p className="mt-7 max-w-lg text-pretty text-base leading-7 opacity-0 sm:opacity-1 sm:text-[#183126]/65 sm:text-lg sm:leading-8">
            Klijenti rezerviraju online, a vaš tim vodi usluge, raspored i
            termine na jednom mirnom mjestu.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={bookingHref}
              className="group inline-flex items-center justify-center gap-3 rounded-full bg-[#d86f3d] px-6 py-3.5 font-medium text-white shadow-[0_14px_35px_rgba(161,77,39,0.22)] transition-all hover:-translate-y-0.5 hover:bg-[#c96032]"
            >
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
              Otvori rezervacije
              <ArrowUpRight
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/prijava"
              className="inline-flex items-center justify-center rounded-full border border-[#183126]/15 bg-white/50 px-6 py-3.5 font-medium backdrop-blur-sm transition-colors hover:bg-white/80"
            >
              Prijava za djelatnike
            </Link>
          </div>

          <div className="mt-9 hidden items-center gap-5 text-sm text-[#183126]/55 sm:flex">
            <div className="flex -space-x-2" aria-hidden="true">
              {["#315744", "#d86f3d", "#9ab9ae"].map((color) => (
                <span
                  key={color}
                  className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#f3ecdd] text-[10px] font-semibold text-white"
                  style={{ backgroundColor: color }}
                >
                  ✓
                </span>
              ))}
            </div>
            <p>
              Manje poruka. <span className="font-medium">Više termina.</span>
            </p>
          </div>
        </div>
      </div>

      {motionStatus === "idle" && (
        <button
          type="button"
          onClick={() => void enableMotionTracking()}
          aria-label="Uključi praćenje pokretom"
          title="Uključi praćenje pokretom"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-50 grid h-14 w-14 place-items-center rounded-full border border-[#183126]/15 bg-white/80 shadow-[0_12px_32px_rgba(24,49,38,0.2)] backdrop-blur-md transition-transform active:scale-95 sm:hidden"
        >
          <Image
            src="/assets/icons/rotate.png"
            alt=""
            width={64}
            height={64}
            aria-hidden="true"
            className="h-8 w-8 object-contain"
          />
        </button>
      )}

      {/* <div className="absolute bottom-8 right-8 z-20 hidden items-center gap-3 rounded-full border border-[#183126]/10 bg-white/60 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/65 shadow-sm backdrop-blur-md lg:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-[#d86f3d]" />
        Pomakni pokazivač — gleda te
      </div> */}
    </section>
  );
}
