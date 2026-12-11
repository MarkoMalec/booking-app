"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { Check } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {
  AppScreenshot,
  appScreenshots,
} from "~/components/landing/app-screenshot";
import { Eyebrow } from "~/components/landing/eyebrow";
import { PINNABLE } from "~/components/landing/rhythm-chapters";
import { TitleH2 } from "~/components/ui/title-h2";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/* ------------------------------------------------------------------ */
/*  2. ScheduleCinema — pinned zoom reveal of the schedule             */
/* ------------------------------------------------------------------ */

export function ScheduleCinema() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ motion: MOTION_OK, handoff: PINNABLE }, (context) => {
        if (!context.conditions?.motion) return;

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: rootRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 1,
          },
        });

        timeline
          .fromTo(
            "[data-cinema-frame]",
            { scale: 0.5, yPercent: 36, rotate: -5 },
            {
              scale: 1,
              yPercent: 0,
              rotate: 0,
              duration: 1,
              ease: "power1.inOut",
            },
            0,
          )
          .to(
            "[data-cinema-headline]",
            { yPercent: -45, autoAlpha: 0, duration: 0.4, ease: "power1.in" },
            0.16,
          )
          .fromTo(
            "[data-cinema-chip]",
            { autoAlpha: 0, y: 42 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.2,
              stagger: 0.1,
              ease: "power2.out",
            },
            0.74,
          );

        if (!context.conditions.handoff) return;

        /* Handoff: the screen dims to green, then the bezel grows into the
           exact rect of the RhythmChapters panel, which takes over in place
           as its own pin begins. Layout offsets ignore the zoom transform,
           so this is the frame's resting rect. */
        const frame = rootRef.current!.querySelector<HTMLElement>(
          "[data-cinema-frame]",
        )!;
        const room =
          rootRef.current!.querySelector<HTMLElement>("[data-cinema-room]")!;
        /* One proxy drives the room, redrawn from its two progresses on every
           update — so scrubbing either way, or a refresh mid-handoff, always
           lands on exactly one state. */
        const handoff = { dim: 0, grow: 0 };
        const drawRoom = () => {
          const { dim, grow } = handoff;
          const top = frame.offsetTop - room.offsetTop;
          const left = frame.offsetLeft - room.offsetLeft;
          const bottom = room.offsetHeight - top - frame.offsetHeight;
          const right = room.offsetWidth - left - frame.offsetWidth;
          const px = (value: number) => `${Math.max(0, value) * (1 - grow)}px`;
          room.style.clipPath = `inset(${px(top)} ${px(right)} ${px(bottom)} ${px(left)} round ${48 + 8 * grow}px)`;
          room.style.opacity = String(dim);
          room.style.visibility = dim > 0 ? "visible" : "hidden";
        };
        drawRoom();
        /* Layout (and so the frame rect) changes on resize. */
        ScrollTrigger.addEventListener("refresh", drawRoom);

        timeline
          .fromTo(
            "[data-cinema-chip]",
            { autoAlpha: 1, y: 0 },
            {
              autoAlpha: 0,
              y: -16,
              duration: 0.12,
              stagger: 0.04,
              immediateRender: false,
            },
            1.08,
          )
          .fromTo(
            handoff,
            { dim: 0 },
            {
              dim: 1,
              duration: 0.18,
              ease: "power1.inOut",
              immediateRender: false,
              onUpdate: drawRoom,
            },
            1.12,
          )
          .fromTo(
            handoff,
            { grow: 0 },
            {
              grow: 1,
              duration: 0.5,
              ease: "power3.inOut",
              immediateRender: false,
              onUpdate: drawRoom,
            },
            1.3,
          )
          /* Hold the handed-over room for a beat before the pin swaps. */
          .to({}, { duration: 0.12 });

        return () => {
          ScrollTrigger.removeEventListener("refresh", drawRoom);
          room.style.clipPath = "";
          room.style.opacity = "";
          room.style.visibility = "";
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      id="mogucnosti"
      aria-labelledby="cinema-title"
      className="relative h-[260vh] lg:h-[330vh]"
    >
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden">
        {/* Masked so the blurred glows fade in, instead of being clipped into a hard band at the top. */}
        <div className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_12rem)]" aria-hidden="true">
          <div
            className="absolute -left-40 top-1/3 h-[32rem] w-[32rem] rounded-full bg-[#d86f3d]/10 blur-[110px]"
          />
          <div
            className="absolute -right-40 top-0 h-[38rem] w-[38rem] rounded-full bg-[#9ab9ae]/25 blur-[130px]"
          />
        </div>

        <div
          data-cinema-headline
          className="absolute inset-x-0 top-[13%] z-10 px-4 text-center"
        >
          <Eyebrow>Sve na jednom mjestu</Eyebrow>
          <TitleH2
            id="cinema-title"
            className="mx-auto mt-7 max-w-[13ch] text-balance text-[clamp(3rem,6.6vw,6.8rem)] font-semibold leading-[0.9] tracking-[-0.07em] text-[#183126]"
          >
            Cijeli tjedan.
            <span className="block font-normal italic text-[#d86f3d]">
              Jedan miran pogled.
            </span>
          </TitleH2>
        </div>

        <div
          data-cinema-frame
          className="relative w-[min(1100px,94vw)] will-change-transform"
        >
          <div
            className="bg-[#183126]/18 pointer-events-none absolute inset-x-[8%] bottom-[-6%] h-1/3 rounded-full blur-[70px]"
            aria-hidden="true"
          />
          <div className="border-[#183126]/12 relative overflow-hidden rounded-[1.75rem] border bg-[#183126] p-2 shadow-[0_50px_120px_rgba(24,49,38,0.2)] sm:rounded-[3rem] sm:p-3">
            <div className="overflow-hidden rounded-[1.25rem] bg-[#f3ecdd] sm:rounded-[2.25rem]">
              <AppScreenshot
                src={appScreenshots.calendarWeek.src}
                alt={appScreenshots.calendarWeek.alt}
                sizes="(max-width: 1160px) 94vw, 1100px"
              />
            </div>
          </div>

          <div
            data-cinema-chip
            className="absolute -top-5 right-2 hidden items-center gap-3 rounded-full border border-white/60 bg-white/75 px-4 py-3 text-xs font-medium text-[#183126] shadow-[0_20px_50px_rgba(24,49,38,0.15)] backdrop-blur-xl sm:flex"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d86f3d] text-white">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
            Novi termin je potvrđen
          </div>

          <div
            data-cinema-chip
            className="absolute -bottom-5 left-[7%] hidden rounded-full border border-[#183126]/10 bg-[#f3ecdd]/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#183126]/60 shadow-lg backdrop-blur-xl md:block"
          >
            Jedan pogled. Cijeli dan.
          </div>
        </div>

        {/* Same rect and colour as the RhythmChapters panel — the handoff. */}
        <div
          data-cinema-room
          className="invisible absolute inset-x-4 inset-y-0 z-20 my-auto h-[min(calc(100svh-9rem),48rem)] bg-[#183126]"
          aria-hidden="true"
        />
      </div>
    </section>
  );
}
