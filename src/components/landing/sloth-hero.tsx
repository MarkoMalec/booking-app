"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { trackSloth } from "~/lib/sloth-tracking";
import { Title } from "~/components/ui/title";
import { cn } from "~/lib/utils";

const subject = { x: 1280, y: 128, width: 1280, height: 1920 };
type MotionStatus = "idle" | "requesting" | "active" | "denied" | "unsupported";

type PermissionCapableDeviceOrientationEvent = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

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
   * Custom content. Any of these replaces the default hero copy. Tracking
   * also covers the search controls and the fixed header.
   * - `behind`: full-hero layer painted under the sloth.
   * - `children`: full-hero layer over the sloth (pointer-events off; opt in per element).
   * - `belly`: centered on the sloth's belly, scaling with the sloth.
   */
  behind?: ReactNode;
  children?: ReactNode;
  belly?: ReactNode;
};

export function SlothHero({
  frameRate = 24,
  frameCount = 180,
  sourceWidth = 3840,
  sourceHeight = 2160,
  slothHeadY = 590,
  posterSrc = "/assets/sloth-poses/center-newer.jpg",
  videoSources,
  videoCrop = videoSources ? undefined : subject,
  className,
  frameClassName,
  behind,
  children,
  belly,
}: SlothHeroProps = {}) {
  const hasCustomContent = Boolean(behind ?? children ?? belly);
  const frameClasses = cn("relative w-full max-w-[1500px]", frameClassName);
  const heroRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const posterRef = useRef<HTMLImageElement>(null);
  const [motionStatus, setMotionStatus] = useState<MotionStatus>("idle");
  const tilt = motionStatus === "active";

  useEffect(() => {
    const section = heroRef.current;
    const frame = frameRef.current;
    if (!section || !frame) return;
    return trackSloth({
      section,
      frame,
      canvas: canvasRef.current,
      poster: posterRef.current,
      video: videoRef.current,
      frameCount,
      frameRate,
      headFraction: slothHeadY / sourceHeight,
      tilt,
    });
  }, [frameCount, frameRate, slothHeadY, sourceHeight, tilt, videoSources]);

  const enableMotionTracking = async () => {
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

      setMotionStatus("active");
    } catch {
      setMotionStatus("denied");
    }
  };

  return (
    <>
      <section
        ref={heroRef}
        className={cn(
          "relative isolate min-h-[820px] overflow-hidden pt-16 text-[#183126] sm:overflow-visible lg:max-h-[1100px] lg:min-h-[1080px]",
          className,
        )}
      >
        {behind && (
          <div className="pointer-events-none absolute inset-0">{behind}</div>
        )}
        <div
          role="img"
          aria-label="Sloth character that smoothly follows the cursor"
          data-direction="center"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            ref={frameRef}
            className={frameClasses}
            style={{ aspectRatio: `${sourceWidth} / ${sourceHeight}` }}
          >
            <div
              className="absolute"
              aria-hidden="true"
              style={{
                left: `${((videoCrop?.x ?? 0) / sourceWidth) * 100}%`,
                top: `${((videoCrop?.y ?? 0) / sourceHeight) * 100}%`,
                width: `${((videoCrop?.width ?? sourceWidth) / sourceWidth) * 100}%`,
                height: `${((videoCrop?.height ?? sourceHeight) / sourceHeight) * 100}%`,
              }}
            >
              {videoSources ? (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  preload="auto"
                  poster={posterSrc}
                  disablePictureInPicture
                  tabIndex={-1}
                  className="size-full"
                >
                  {videoSources.map((source) => (
                    <source
                      key={source.src}
                      src={source.src}
                      type={source.type}
                    />
                  ))}
                </video>
              ) : (
                <>
                  <Image
                    ref={posterRef}
                    src="/assets/sloth-motion/0.webp"
                    alt=""
                    fill
                    preload
                    unoptimized
                    draggable={false}
                  />
                  <canvas
                    ref={canvasRef}
                    className="invisible absolute inset-0 size-full"
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {!hasCustomContent && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-b from-[#f3ecdd] via-[#f3ecdd]/20 to-transparent sm:hidden"
          />
        )}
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
                  <div className="absolute top-[64%] left-1/2 -translate-x-1/2 -translate-y-1/2">
                    {belly}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="relative z-10 container grid pt-12 pb-16 sm:min-h-[920px] sm:pt-4 sm:pb-0 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.95fr)_minmax(280px,0.72fr)] xl:gap-x-6">
            <div className="max-w-xl sm:max-w-136 xl:max-w-none xl:self-center">
              {/* <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#183126]/10 bg-white/55 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] backdrop-blur-xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d86f3d] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d86f3d]" />
            </span>
            Rezervacije bez stresa
          </div> */}
              <div className="mb-6 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold tracking-[0.16em] uppercase backdrop-blur-xs">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d86f3d] opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d86f3d]" />
                </span>
                Rezervacije bez stresa
              </div>

              <Title className="max-w-[9ch] text-[clamp(3.4rem,6.3vw,6.75rem)] leading-[0.88] font-semibold tracking-[-0.07em] text-balance">
                Vaš raspored,
                <span className="mt-2 block font-normal text-[#d86f3d] italic">
                  bez žurbe.
                </span>
              </Title>
            </div>

            <div className="mb-24 max-w-xl sm:max-w-136 lg:max-w-[24rem] xl:col-start-3 xl:mt-0 xl:self-end xl:justify-self-end">
              <p className="max-w-[170px] text-base leading-7 text-pretty sm:max-w-md sm:text-lg sm:leading-8 sm:text-[#183126]/65 xl:text-xl xl:leading-7 xl:text-[#183126]/70">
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
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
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
                  Manje poruka.{" "}
                  <span className="font-medium">Više termina.</span>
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
          className="fixed right-[max(1.25rem,env(safe-area-inset-right))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-50 grid h-12 w-12 place-items-center rounded-full border border-[#183126]/15 bg-white/80 shadow-[0_12px_32px_rgba(24,49,38,0.2)] backdrop-blur-md transition-transform active:scale-95 motion-reduce:hidden sm:hidden"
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
