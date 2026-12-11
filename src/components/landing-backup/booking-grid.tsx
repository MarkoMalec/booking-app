"use client";

import { useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { Eyebrow } from "~/components/landing/eyebrow";
import { TitleH2 } from "~/components/ui/title-h2";
import { cn } from "~/lib/utils";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/**
 * The columns only drift where there is room to pin them. Narrower, shorter
 * or reduced-motion viewports get the same grid, standing still.
 */
const SCRUBBABLE = `(min-width: 1024px) and (min-height: 640px) and ${MOTION_OK}`;

/* ------------------------------------------------------------------ */
/*  BookingGrid — booked time drifting up through a standing grid      */
/* ------------------------------------------------------------------ */

/**
 * Booked time is mostly neutral; the sage and the accent are punctuation, and
 * a slot that takes a booking mid-scroll always lands on the accent.
 */
const tones = [
  {
    fill: "rgba(24,49,38,0.075)",
    line: "rgba(24,49,38,0.16)",
    empty: "rgba(24,49,38,0.14)",
  },
  {
    fill: "rgba(154,185,174,0.34)",
    line: "rgba(154,185,174,0.55)",
    empty: "rgba(154,185,174,0.45)",
  },
  {
    fill: "rgba(216,111,61,0.16)",
    line: "rgba(216,111,61,0.32)",
    empty: "rgba(216,111,61,0.26)",
  },
];

type Block = {
  /** Empty time above the block, in grid units. */
  gap: number;
  /** How long it runs, in grid units. */
  size: number;
  /** Index into `tones`; neutral when left out. */
  tone?: 1 | 2;
  /** An open slot: outlined, and "fills" takes a booking as you scroll. */
  slot?: "open" | "fills";
};

/**
 * Hand-set rather than random: the gaps carry the composition, and a column
 * has to stay taller than the window plus everything it travels.
 */
const columns: { speed: number; blocks: Block[] }[] = [
  {
    speed: 1,
    blocks: [
      { gap: 4, size: 5 },
      { gap: 2, size: 3, tone: 1 },
      { gap: 5, size: 7 },
      { gap: 2, size: 4, tone: 2, slot: "fills" },
      { gap: 3, size: 6 },
      { gap: 6, size: 3, tone: 2 },
      { gap: 2, size: 8 },
      { gap: 4, size: 4 },
      { gap: 3, size: 5, tone: 1 },
      { gap: 5, size: 6 },
      { gap: 2, size: 3, slot: "open" },
      { gap: 4, size: 7 },
      { gap: 3, size: 4, tone: 2 },
      { gap: 6, size: 5 },
      { gap: 2, size: 6 },
    ],
  },
  {
    speed: 1.22,
    blocks: [
      { gap: 2, size: 4 },
      { gap: 5, size: 6, tone: 1 },
      { gap: 3, size: 3 },
      { gap: 6, size: 5, tone: 2 },
      { gap: 2, size: 8 },
      { gap: 4, size: 4 },
      { gap: 3, size: 5, tone: 2, slot: "fills" },
      { gap: 5, size: 3 },
      { gap: 2, size: 7, tone: 1 },
      { gap: 6, size: 4 },
      { gap: 3, size: 6 },
      { gap: 4, size: 5 },
      { gap: 2, size: 4, tone: 2 },
      { gap: 5, size: 7 },
      { gap: 3, size: 4, tone: 1 },
    ],
  },
  {
    speed: 0.87,
    blocks: [
      { gap: 6, size: 3 },
      { gap: 3, size: 6, tone: 2 },
      { gap: 4, size: 4, slot: "open" },
      { gap: 2, size: 9 },
      { gap: 5, size: 3, tone: 1 },
      { gap: 3, size: 5 },
      { gap: 6, size: 6 },
      { gap: 2, size: 4, tone: 1 },
      { gap: 4, size: 7 },
      { gap: 5, size: 3 },
      { gap: 3, size: 5, tone: 2 },
      { gap: 6, size: 4 },
      { gap: 2, size: 6 },
      { gap: 4, size: 4 },
      { gap: 3, size: 8, tone: 1 },
    ],
  },
  {
    speed: 1.11,
    blocks: [
      { gap: 3, size: 6 },
      { gap: 5, size: 4, tone: 1 },
      { gap: 2, size: 3 },
      { gap: 6, size: 7, tone: 2 },
      { gap: 3, size: 5 },
      { gap: 4, size: 4, tone: 2, slot: "fills" },
      { gap: 2, size: 8 },
      { gap: 5, size: 3, tone: 1 },
      { gap: 3, size: 6 },
      { gap: 6, size: 5 },
      { gap: 2, size: 4, tone: 2 },
      { gap: 4, size: 6 },
      { gap: 5, size: 3 },
      { gap: 3, size: 5, tone: 1 },
      { gap: 2, size: 7 },
    ],
  },
  {
    speed: 0.94,
    blocks: [
      { gap: 5, size: 4 },
      { gap: 2, size: 7, tone: 1 },
      { gap: 4, size: 3 },
      { gap: 6, size: 5, tone: 2 },
      { gap: 3, size: 6 },
      { gap: 2, size: 4 },
      { gap: 5, size: 8, tone: 1 },
      { gap: 3, size: 3 },
      { gap: 6, size: 5 },
      { gap: 2, size: 6, tone: 2 },
      { gap: 4, size: 4, slot: "open" },
      { gap: 5, size: 7 },
      { gap: 3, size: 5 },
      { gap: 2, size: 3, tone: 1 },
      { gap: 4, size: 6 },
    ],
  },
  {
    speed: 1.16,
    blocks: [
      { gap: 2, size: 5 },
      { gap: 6, size: 4, tone: 2 },
      { gap: 3, size: 6, tone: 1 },
      { gap: 5, size: 3 },
      { gap: 2, size: 8 },
      { gap: 4, size: 5 },
      { gap: 6, size: 4, tone: 1 },
      { gap: 3, size: 7 },
      { gap: 2, size: 3, tone: 2 },
      { gap: 5, size: 5 },
      { gap: 4, size: 6 },
      { gap: 2, size: 4 },
      { gap: 6, size: 5, tone: 1 },
      { gap: 3, size: 3 },
      { gap: 2, size: 7 },
    ],
  },
];

const facts = [
  "Dvostruke rezervacije nisu moguće",
  "Pauze i smjene su već uračunate",
  "Pomak termina — jedan povlak",
];

/** Where the fill-ins happen, as a fraction of the section's scroll. */
const FILL_AT = [0.22, 0.44, 0.66];

export function BookingGrid() {
  const rootRef = useRef<HTMLElement>(null);
  const [scrubbed, setScrubbed] = useState(false);

  /* Server-rendered and small-screen readers get the standing grid; the drift
     is switched on only once the viewport can carry a pinned section. */
  useEffect(() => {
    const query = window.matchMedia(SCRUBBABLE);
    const sync = () => setScrubbed(query.matches);

    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || !scrubbed) return;

      const frame = root.querySelector<HTMLElement>("[data-window]");
      const tracks = gsap.utils.toArray<HTMLElement>("[data-track]");
      if (!frame || tracks.length === 0) return;

      /* Never travel further than a column has left to give, so no column can
         run out of blocks and leave a hole at the bottom of the frame. */
      const travelOf = (track: HTMLElement, speed: number) =>
        -Math.min(
          Math.max(0, track.scrollHeight - frame.clientHeight),
          frame.clientHeight * speed,
        );

      /* An open slot takes its booking mid-scroll — the only thing in the
         field that changes rather than moves. Nothing below renders up front,
         so this is what puts the slots back to empty, including after a
         refresh, which strips every inline style the timeline had written. */
      const slots = gsap.utils.toArray<HTMLElement>("[data-fills]");
      const facts_ = gsap.utils.toArray<HTMLElement>("[data-fact]");

      const rest = () => {
        slots.forEach((slot) => {
          gsap.set(slot, {
            backgroundColor: "rgba(0,0,0,0)",
            borderColor: slot.dataset.empty,
          });
        });
        gsap.set(facts_, { autoAlpha: 0, y: 14 });
      };

      rest();

      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.8,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            rest();
            timeline.progress(0).progress(self.progress);
          },
        },
      });

      tracks.forEach((track, index) => {
        const speed = columns[index]?.speed ?? 1;
        timeline.fromTo(
          track,
          { y: 0 },
          {
            y: () => travelOf(track, speed),
            duration: 1,
            ease: "none",
            immediateRender: false,
          },
          0,
        );
      });

      slots.forEach((slot, index) => {
        timeline.fromTo(
          slot,
          { backgroundColor: "rgba(0,0,0,0)", borderColor: slot.dataset.empty },
          {
            backgroundColor: slot.dataset.fill,
            borderColor: slot.dataset.line,
            duration: 0.06,
            ease: "power1.out",
            immediateRender: false,
          },
          FILL_AT[index] ?? 0.5,
        );
      });

      facts_.forEach((fact, index) => {
        timeline.fromTo(
          fact,
          { autoAlpha: 0, y: 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.09,
            ease: "power2.out",
            immediateRender: false,
          },
          0.08 + index * 0.15,
        );
      });

      rest();
    },
    { scope: rootRef, dependencies: [scrubbed], revertOnUpdate: true },
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="bookinggrid-title"
      className={cn("relative", scrubbed && "h-[210vh]")}
    >
      <div className={cn(scrubbed && "sticky top-0 h-svh")}>
        <div
          className={cn(
            "px-6 sm:px-10 lg:px-14",
            scrubbed
              ? "flex h-svh flex-col pb-12 pt-24"
              : "py-20 sm:py-24 lg:py-28",
          )}
        >
          <div
            className={cn(
              "relative",
              scrubbed && "flex min-h-0 flex-1 flex-col",
            )}
          >
            {/* The standing grid */}
            <div
              className="pointer-events-none absolute inset-0 hidden grid-cols-10 lg:grid"
              aria-hidden="true"
            >
              {Array.from({ length: 10 }).map((_, index) => (
                <span
                  key={index}
                  className="border-r border-[#183126]/[0.16]"
                />
              ))}
            </div>

            <div
              className={cn(
                "relative gap-y-12",
                scrubbed
                  ? "grid min-h-0 flex-1 grid-cols-10"
                  : "grid lg:grid-cols-10",
              )}
            >
              <div className="flex flex-col items-start justify-center pr-0 lg:col-span-4 lg:pr-12 xl:pr-16">
                <Eyebrow>Kalendar</Eyebrow>

                <TitleH2
                  id="bookinggrid-title"
                  className="mt-7 max-w-[14ch] text-balance text-[clamp(2.3rem,min(3.4vw,6.4svh),3.9rem)] font-semibold leading-[0.95] tracking-[-0.06em] text-[#183126]"
                >
                  Termin po termin,
                  <span className="block font-normal italic text-[#d86f3d]">
                    bez preklapanja.
                  </span>
                </TitleH2>

                <p className="mt-6 max-w-[40ch] text-[15px] leading-[1.75] text-[#183126]/60 lg:text-base">
                  Svaki termin ima svoje mjesto i svoje trajanje. Slobodni se
                  popunjavaju dok vi radite — nikad dva u isto vrijeme.
                </p>

                <ul className="mt-9 w-full max-w-md">
                  {facts.map((fact) => (
                    <li
                      key={fact}
                      data-fact
                      className="border-t border-[#183126]/15 py-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#183126]/55 last:border-b"
                    >
                      {fact}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                data-window
                className={cn(
                  "relative overflow-hidden lg:col-span-6",
                  scrubbed ? "min-h-0 flex-1" : "h-[26rem] sm:h-[32rem]",
                )}
                aria-hidden="true"
              >
                <div className="grid h-full grid-cols-3 [--u:0.8rem] sm:[--u:0.9rem] lg:grid-cols-6 lg:[--u:1rem]">
                  {columns.map(({ blocks }, column) => (
                    <div
                      key={column}
                      className={cn(
                        /* Below lg the standing grid is not drawn behind the
                           field, so the columns carry their own rules. */
                        "relative border-r border-[#183126]/[0.16] px-2 lg:border-0 lg:px-3",
                        column === 0 && "border-l",
                        column > 2 && "hidden lg:block",
                      )}
                    >
                      <div data-track className="will-change-transform">
                        {blocks.map((block, index) => {
                          const tone = tones[block.tone ?? 0]!;
                          const open = block.slot !== undefined;
                          return (
                            <div
                              key={index}
                              data-fills={
                                block.slot === "fills" ? "true" : undefined
                              }
                              data-fill={tone.fill}
                              data-line={tone.line}
                              data-empty={tone.empty}
                              className="rounded-md border"
                              style={{
                                marginTop: `calc(var(--u) * ${block.gap})`,
                                height: `calc(var(--u) * ${block.size})`,
                                backgroundColor: open
                                  ? "transparent"
                                  : tone.fill,
                                borderColor: open ? tone.empty : tone.line,
                                borderStyle:
                                  block.slot === "open" ? "dashed" : "solid",
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
