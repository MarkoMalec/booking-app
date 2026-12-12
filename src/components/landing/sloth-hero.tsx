"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { Title } from "~/components/ui/title";
import { cn } from "~/lib/utils";
import { createVideoFrameScrubber } from "~/lib/video-frame-scrubber";

const DEFAULT_FRAME_RATE = 24;
const DEFAULT_FRAME_COUNT = 180;
// const DEFAULT_SOURCE_WIDTH = 1920;
// const DEFAULT_SOURCE_HEIGHT = 1080;
const DEFAULT_SOURCE_WIDTH = 3840;
const DEFAULT_SOURCE_HEIGHT = 2160;
const DEFAULT_SLOTH_HEAD_Y = 500;
// Retain the 4K subject pixels, omitting empty margins from video decoding.
const DEFAULT_VIDEO_CROP = { x: 1280, y: 128, width: 1280, height: 1920 };
const DEFAULT_POSTER_SRC = "/assets/sloth-poses/center-newer.jpg";
const DEFAULT_VIDEO_POSTER_SRC =
  "/assets/sloth-poses/sloth-cursor-loop-transparent-poster.webp";
const DEFAULT_VIDEO_SOURCES = [
  {
    // Every frame is a keyframe, allowing rapid seeks in either direction.
    src: "/assets/videos/sloth-cursor-loop-transparent-scrub.webm",
    type: "video/webm",
  },
] as const;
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
type MotionStatus = "idle" | "requesting" | "active" | "denied" | "unsupported";

type PermissionCapableDeviceOrientationEvent = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function wrapPlayhead(time: number, duration: number) {
  return ((time % duration) + duration) % duration;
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

export type SlothVideoSource = {
  src: string;
  type: string;
};

export type SlothHeroProps = {
  frameRate?: number;
  frameCount?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  slothHeadY?: number;
  posterSrc?: string;
  videoSources?: readonly SlothVideoSource[];
  videoCrop?: { x: number; y: number; width: number; height: number };
  /** Section and sloth-frame classes, merged over the defaults. */
  className?: string;
  frameClassName?: string;
  /**
   * Custom content. Any of these replaces the default hero copy. Pointer
   * events inside still bubble to the section, so the head keeps tracking.
   * - `behind`: full-hero layer painted under the sloth.
   * - `children`: full-hero layer over the sloth (pointer-events off; opt in per element).
   * - `belly`: centered on the sloth's belly, scaling with the sloth.
   */
  behind?: ReactNode;
  children?: ReactNode;
  belly?: ReactNode;
};

export function SlothHero({
  frameRate = DEFAULT_FRAME_RATE,
  frameCount = DEFAULT_FRAME_COUNT,
  sourceWidth = DEFAULT_SOURCE_WIDTH,
  sourceHeight = DEFAULT_SOURCE_HEIGHT,
  slothHeadY = DEFAULT_SLOTH_HEAD_Y,
  posterSrc = DEFAULT_POSTER_SRC,
  videoSources = DEFAULT_VIDEO_SOURCES,
  videoCrop = videoSources === DEFAULT_VIDEO_SOURCES
    ? DEFAULT_VIDEO_CROP
    : undefined,
  className,
  frameClassName,
  behind,
  children,
  belly,
}: SlothHeroProps = {}) {
  const hasCustomContent = Boolean(behind ?? children ?? belly);
  const frameClasses = cn("relative w-full max-w-[1500px]", frameClassName);
  const loopDuration = frameCount / frameRate;
  const heroRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoFrameRef = useRef<HTMLDivElement>(null);
  const scrubberRef = useRef<ReturnType<typeof createVideoFrameScrubber> | null>(
    null,
  );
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
  const [, setIsTracking] = useState(false);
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

  const animateToAngle = useCallback(
    (angle: number) => {
      const video = videoRef.current;
      if (!video || !isVideoReadyRef.current) return;

      const targetTime = (normalizeAngle(angle) / FULL_TURN) * loopDuration;
      const currentTime = playheadRef.current.time;
      const wrappedCurrentTime = wrapPlayhead(currentTime, loopDuration);
      let distance = targetTime - wrappedCurrentTime;

      // The directional clip is a true loop. Keeping the playhead unwrapped lets
      // it cross the up-left/up seam without ever touching the center pose.
      if (distance > loopDuration / 2) distance -= loopDuration;
      if (distance < -loopDuration / 2) distance += loopDuration;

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
          const wrappedTime = wrapPlayhead(
            playheadRef.current.time,
            loopDuration,
          );
          scrubberRef.current?.seek(Math.round(wrappedTime * frameRate));
        },
      });
    },
    [frameRate, loopDuration],
  );

  const readPointer = useCallback(() => {
    frameRef.current = null;

    const hero = heroRef.current;
    const video = videoRef.current;
    if (!hero || !video) return;

    const videoRect = videoFrameRef.current?.getBoundingClientRect();
    if (!videoRect) return;
    const coverScale = Math.max(
      videoRect.width / sourceWidth,
      videoRect.height / sourceHeight,
    );
    const renderedHeight = sourceHeight * coverScale;
    const imageOffsetY = (videoRect.height - renderedHeight) / 2;
    const originX = videoRect.left + videoRect.width / 2;
    const originY = videoRect.top + imageOffsetY + slothHeadY * coverScale;
    const deltaX = pointerRef.current.x - originX;
    const deltaY = pointerRef.current.y - originY;
    const deadZone = Math.max(
      44,
      Math.min(videoRect.width, videoRect.height) * 0.065,
    );

    // hero.style.setProperty(
    //   "--cursor-x",
    //   `${pointerRef.current.x - heroRect.left}px`,
    // );
    // hero.style.setProperty(
    //   "--cursor-y",
    //   `${pointerRef.current.y - heroRect.top}px`,
    // );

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
  }, [
    animateToAngle,
    setCentered,
    setCurrentDirection,
    slothHeadY,
    sourceHeight,
    sourceWidth,
  ]);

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
        naturalX * Math.cos(screenRadians) + naturalY * Math.sin(screenRadians);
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

      motionFrameRef.current ??= requestAnimationFrame(readMotion);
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
      const OrientationEvent =
        DeviceOrientationEvent as PermissionCapableDeviceOrientationEvent;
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

    frameRef.current ??= requestAnimationFrame(readPointer);
  };

  const handlePointerLeave = () => {
    setCentered(true);
    setCurrentDirection("center");
    setIsTracking(false);
    tweenRef.current?.kill();
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    scrubberRef.current?.cancel();
  };

  const handleVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video || isVideoReadyRef.current) return;

    isVideoReadyRef.current = true;
    scrubberRef.current?.seek(0);
    playheadRef.current.time = 0;
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const scrubber = createVideoFrameScrubber(video, frameRate, frameCount);
    scrubberRef.current = scrubber;
    isVideoReadyRef.current = false;

    video.addEventListener("loadeddata", handleVideoReady);
    video.addEventListener("canplay", handleVideoReady);
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      handleVideoReady();
    }

    return () => {
      video.removeEventListener("loadeddata", handleVideoReady);
      video.removeEventListener("canplay", handleVideoReady);
      scrubber.dispose();
      scrubberRef.current = null;
      isVideoReadyRef.current = false;
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
      }
      motionFrameRef.current = null;
      tweenRef.current?.kill();
    };
  }, [frameCount, frameRate, handleVideoReady]);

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
    <>
    <section
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative isolate min-h-[820px] overflow-hidden pt-16 text-[#183126] [--cursor-x:75%] [--cursor-y:35%] sm:overflow-visible lg:max-h-[1100px] lg:min-h-[1080px]",
        className,
      )}
    >
      {behind && (
        <div className="pointer-events-none absolute inset-0">{behind}</div>
      )}
      <div
        role="img"
        aria-label="Sloth character that smoothly follows the cursor"
        data-direction={direction}
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          ref={videoFrameRef}
          className={frameClasses}
          style={{ aspectRatio: `${sourceWidth} / ${sourceHeight}` }}
        >
          <video
            ref={videoRef}
            muted
            playsInline
            preload="auto"
            poster={
              videoSources === DEFAULT_VIDEO_SOURCES
                ? DEFAULT_VIDEO_POSTER_SRC
                : posterSrc
            }
            disablePictureInPicture
            tabIndex={-1}
            aria-hidden="true"
            className="absolute"
            style={{
              left: `${((videoCrop?.x ?? 0) / sourceWidth) * 100}%`,
              top: `${((videoCrop?.y ?? 0) / sourceHeight) * 100}%`,
              width: `${((videoCrop?.width ?? sourceWidth) / sourceWidth) * 100}%`,
              height: `${((videoCrop?.height ?? sourceHeight) / sourceHeight) * 100}%`,
            }}
          >
            {videoSources.map((source) => (
              <source key={source.src} src={source.src} type={source.type} />
            ))}
          </video>
        </div>
        <Image
          src={posterSrc}
          alt=""
          width={sourceWidth}
          height={sourceHeight}
          priority
          sizes="(max-width: 639px) 180vw, 100vw"
          aria-hidden="true"
          className={`absolute bottom-5 left-[70%] h-auto w-[180%] max-w-none -translate-x-1/2 select-none transition-opacity duration-300 ease-out motion-reduce:duration-0 sm:inset-0 sm:h-full sm:w-full sm:max-w-full sm:translate-x-0 sm:object-cover sm:object-center ${isCentered ? "opacity-0" : "opacity-0"}`}
        />
      </div>

      {!hasCustomContent && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-b from-[#f3ecdd] via-[#f3ecdd]/20 to-transparent sm:hidden"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden [background:linear-gradient(90deg,rgba(243,236,221,0.98)_0%,rgba(243,236,221,0.88)_25%,rgba(243,236,221,0.28)_42%,rgba(243,236,221,0)_58%)] sm:hidden"
      />
      {/* <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 [background:radial-gradient(360px_circle_at_var(--cursor-x)_var(--cursor-y),rgba(255,255,255,0.36),transparent_72%)] motion-reduce:hidden ${isTracking ? "lg:opacity-100" : ""}`}
      /> */}

      {hasCustomContent ? (
        <>
          {children && (
            <div className="pointer-events-none absolute inset-0 z-10">
              {children}
            </div>
          )}
          {belly && (
            // Same box as the video frame, so the anchor scales with the sloth.
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <div
                className={frameClasses}
                style={{ aspectRatio: `${sourceWidth} / ${sourceHeight}` }}
              >
                {/* 64%: belly height in the 4K frame (crop top 128 + ~1250 into the subject). */}
                <div className="absolute left-1/2 top-[64%] -translate-x-1/2 -translate-y-1/2">
                  {belly}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
      <div className="container relative z-10 grid pb-16 pt-12 sm:min-h-[920px] sm:pb-0 sm:pt-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.95fr)_minmax(280px,0.72fr)] xl:gap-x-6">
        <div className="max-w-xl sm:max-w-136 xl:max-w-none xl:self-center">
          {/* <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#183126]/10 bg-white/55 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] backdrop-blur-xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d86f3d] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d86f3d]" />
            </span>
            Rezervacije bez stresa
          </div> */}
          <div className="mb-6 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] backdrop-blur-xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d86f3d] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d86f3d]" />
            </span>
            Rezervacije bez stresa
          </div>

          <Title className="max-w-[9ch] text-balance text-[clamp(3.4rem,6.3vw,6.75rem)] font-semibold leading-[0.88] tracking-[-0.07em]">
            Vaš raspored,
            <span className="mt-2 block font-normal italic text-[#d86f3d]">
              bez žurbe.
            </span>
          </Title>
        </div>

        <div className="mb-24 max-w-xl sm:max-w-136 lg:max-w-[24rem] xl:col-start-3 xl:mt-0 xl:self-end xl:justify-self-end">
          <p className="max-w-[170px] text-pretty text-base leading-7 sm:max-w-md sm:text-lg sm:leading-8 sm:text-[#183126]/65 xl:text-xl xl:text-[#183126]/70 xl:leading-7">
            Klijenti rezerviraju online, a vaš tim vodi usluge, raspored i
            termine na jednom mirnom mjestu.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row xl:mt-9 xl:items-start">
            <Link
              href="/cijene"
              className="group inline-flex items-center justify-center gap-3 rounded-full bg-[#d86f3d] px-6 py-3.5 font-medium text-white shadow-[0_14px_35px_rgba(161,77,39,0.22)] transition-all hover:-translate-y-0.5 hover:bg-[#c96032]"
            >
              Pogledaj planove
              <ArrowUpRight
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center justify-center rounded-full border border-[#183126]/15 bg-white/50 px-6 py-3.5 font-medium backdrop-blur-xs transition-colors hover:bg-white/80"
            >
              Demo
            </Link>
          </div>

          <div className="mt-9 hidden items-center gap-5 text-sm text-[#183126]/55 sm:flex xl:mt-8 xl:gap-3">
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
      )}


      {/* <div className="absolute bottom-8 right-8 z-20 hidden items-center gap-3 rounded-full border border-[#183126]/10 bg-white/60 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/65 shadow-xs backdrop-blur-md lg:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-[#d86f3d]" />
        Pomakni pokazivač — gleda te
      </div> */}
    </section>

      {/* Outside the section: its `isolate` would trap z-50 below the sections that follow. */}
      {motionStatus === "idle" && (
        <button
          type="button"
          onClick={() => void enableMotionTracking()}
          aria-label="Uključi praćenje pokretom"
          title="Uključi praćenje pokretom"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-50 grid h-12 w-12 place-items-center rounded-full border border-[#183126]/15 bg-white/80 shadow-[0_12px_32px_rgba(24,49,38,0.2)] backdrop-blur-md transition-transform active:scale-95 sm:hidden"
        >
          <Image
            src="/assets/icons/rotate.png"
            alt=""
            width={64}
            height={64}
            aria-hidden="true"
            className="h-6 w-6 object-contain"
          />
        </button>
      )}
    </>
  );
}
