"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {
  AppScreenshot,
  appScreenshots,
} from "~/components/landing/app-screenshot";
import { EmberField } from "~/components/landing/ember-field";
import { Eyebrow } from "~/components/landing/eyebrow";
import { cn } from "~/lib/utils";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/**
 * The pinned spread has to hold a running head, a two-column spread and the
 * chapter index at once, so it only runs where there is room for all three.
 * Everywhere else — narrow, short, or reduced motion — the exact same markup
 * reads as a plain vertical stack.
 */
export const PINNABLE = `(min-width: 1024px) and (min-height: 640px) and ${MOTION_OK}`;

/**
 * Scroll budget per chapter, in timeline units. DWELL is the still moment you
 * read in, SWAP is the turn into the next chapter; the section's scroll length
 * is mapped onto (chapters - 1) * STEP + DWELL of them, so the page spends most
 * of its scroll standing still and only a short burst turning over.
 */
const DWELL = 1;
const SWAP = 0.62;
const STEP = DWELL + SWAP;

/**
 * The pin opens on an empty green room: ScheduleCinema hands over its frame,
 * grown to exactly this panel, and chapter one arrives into it.
 */
const INTRO = 0.55;

/**
 * How far a line travels to clear its mask, in percent of its own height. The
 * masks are padded so diacritics and descenders are not clipped at rest, so a
 * line has to travel past 100% to leave that padding empty too.
 */
const ROLL = 130;

/* ------------------------------------------------------------------ */
/*  3. RhythmChapters — pinned vertical chapters in the dark shell     */
/* ------------------------------------------------------------------ */

const chapters = [
  {
    number: "01",
    label: "Online rezervacije",
    title: "Klijenti rezerviraju",
    accent: "sami.",
    description:
      "Usluga, osoba, termin — tri dodira, i prije nego što ste stigli pogledati mobitel. Vi za to vrijeme radite svoj posao.",
    specs: ["Booking widget", "Radi 24/7", "Bez poziva"],
    screenshot: appScreenshots.bookingForm,
    caption: "Izgled booking forme — s pregledom uživo",
  },
  {
    number: "02",
    label: "Raspored tima",
    title: "Tim ostaje",
    accent: "usklađen.",
    description:
      "Svatko vidi svoje termine, nitko ne pita tko je u dva. Preklapanja se jednostavno ne mogu dogoditi.",
    specs: ["Radna vremena", "Pauze i smjene", "Godišnji"],
    screenshot: appScreenshots.shiftPlanner,
    caption: "Planer smjena — tjedni raspored",
  },
  {
    number: "03",
    label: "Baza klijenata",
    title: "Svaki gost,",
    accent: "zapamćen.",
    description:
      "Povijest posjeta, omiljene usluge i bilješke spremne su prije nego što klijent uđe kroz vrata.",
    specs: ["Povijest posjeta", "Bilješke", "Podsjetnici"],
    screenshot: appScreenshots.clients,
    caption: "Imenik klijenata — kontakti i termini",
  },
];

const TIMELINE_LENGTH = INTRO + (chapters.length - 1) * STEP + DWELL;

export function RhythmChapters() {
  const rootRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const [pinned, setPinned] = useState(false);
  const [active, setActive] = useState(0);

  /* The layout switch lives in state, not in a media query, so that the
     stacked fallback is what renders on the server and for anyone who cannot
     use a pinned section. */
  useEffect(() => {
    const query = window.matchMedia(PINNABLE);
    const sync = () => {
      setPinned(query.matches);
      if (!query.matches) setActive(0);
    };

    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      if (!pinned) {
        const mm = gsap.matchMedia();
        mm.add(MOTION_OK, () => {
          gsap.utils
            .toArray<HTMLElement>("[data-chapter]")
            .forEach((chapter) => {
              gsap.from(chapter, {
                autoAlpha: 0,
                y: 48,
                duration: 0.9,
                ease: "power3.out",
                scrollTrigger: {
                  trigger: chapter,
                  start: "top 82%",
                  toggleActions: "play none none reverse",
                },
              });
            });
        });

        return () => mm.revert();
      }

      const panels = gsap.utils.toArray<HTMLElement>("[data-chapter]");
      const rolls = (panel: HTMLElement) =>
        gsap.utils.toArray<HTMLElement>(panel.querySelectorAll("[data-roll]"));
      const softs = (panel: HTMLElement) =>
        gsap.utils.toArray<HTMLElement>(panel.querySelectorAll("[data-soft]"));

      /* Every chapter waiting below its own masks, the room empty. Every
         tween below states both ends explicitly and renders nothing up front,
         so this one function is the single source of the resting state. */
      const setBaseState = () => {
        gsap.set("[data-intro]", { autoAlpha: 0 });
        panels.forEach((panel) => {
          gsap.set(rolls(panel), { yPercent: ROLL });
          gsap.set(softs(panel), { autoAlpha: 0, y: 20 });
          gsap.set(panel.querySelector("[data-media]"), {
            clipPath: "inset(100% 0% 0% 0%)",
          });
          gsap.set(panel.querySelector("[data-media-inner]"), { yPercent: 8 });
        });

        gsap.set("[data-playhead]", { top: "0%", yPercent: 0 });
      };

      setBaseState();

      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.6,
          onRefresh: (self) => {
            /* A refresh reverts every inline style the timeline had written,
               and a scrubbed timeline only repaints the tweens its playhead
               crosses — so the chapters waiting off-stage would come back
               visible, stacked on the standing one. Re-lay the resting state
               and replay the timeline up to where the reader actually is. */
            setBaseState();
            timeline.progress(0).progress(self.progress);
          },
          onUpdate: (self) => {
            /* The index flips at the midpoint of each turn, so the label
               changes while the chapter is still on its way in. */
            const time = self.progress * TIMELINE_LENGTH - INTRO;
            const next = Math.min(
              panels.length - 1,
              Math.max(0, Math.floor((time + SWAP / 2) / STEP)),
            );
            setActive((current) => (current === next ? current : next));
          },
        },
      });

      triggerRef.current = timeline.scrollTrigger ?? null;

      /* The section overlaps the cinema's last screen, so it stays invisible
         until its own pin begins — the moment the two panels coincide. */
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      gsap.set(stage, { visibility: "hidden" });
      ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: "max",
        onToggle: (self) =>
          gsap.set(stage, { visibility: self.isActive ? "visible" : "hidden" }),
      });

      /* Intro: the room fills in, then chapter one arrives like any other. */
      const first = panels[0]!;
      timeline
        .fromTo(
          "[data-intro]",
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            duration: INTRO * 0.6,
            ease: "power1.out",
            stagger: 0.05,
            immediateRender: false,
          },
          0,
        )
        .fromTo(
          first.querySelector("[data-media]"),
          { clipPath: "inset(100% 0% 0% 0%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: INTRO * 0.8,
            ease: "power2.inOut",
            immediateRender: false,
          },
          INTRO * 0.15,
        )
        .fromTo(
          first.querySelector("[data-media-inner]"),
          { yPercent: 8 },
          {
            yPercent: 0,
            duration: INTRO * 0.8,
            ease: "power2.inOut",
            immediateRender: false,
          },
          INTRO * 0.15,
        )
        .fromTo(
          rolls(first),
          { yPercent: ROLL },
          {
            yPercent: 0,
            duration: INTRO * 0.6,
            ease: "power3.out",
            stagger: 0.045,
            immediateRender: false,
          },
          INTRO * 0.3,
        )
        .fromTo(
          softs(first),
          { autoAlpha: 0, y: 20 },
          {
            autoAlpha: 1,
            y: 0,
            duration: INTRO * 0.5,
            ease: "power2.out",
            stagger: 0.05,
            immediateRender: false,
          },
          INTRO * 0.5,
        );

      /* The playhead rides the column rule for the whole pin — one continuous
         read of how far through the three chapters you are. Travelling on
         percentages of the rule and of itself keeps it correct at any height
         without a single measured pixel. */
      timeline.fromTo(
        "[data-playhead]",
        { top: "0%", yPercent: 0 },
        {
          top: "100%",
          yPercent: -100,
          duration: TIMELINE_LENGTH - INTRO,
          ease: "none",
          immediateRender: false,
        },
        INTRO,
      );

      panels.forEach((panel, index) => {
        if (index === 0) return;

        const previous = panels[index - 1]!;
        const at = INTRO + index * STEP - SWAP;

        /* Out: the standing chapter rolls up behind its own masks. */
        timeline
          .fromTo(
            rolls(previous),
            { yPercent: 0 },
            {
              yPercent: -ROLL,
              duration: SWAP * 0.46,
              ease: "power2.in",
              stagger: 0.035,
              immediateRender: false,
            },
            at,
          )
          .fromTo(
            softs(previous),
            { autoAlpha: 1, y: 0 },
            {
              autoAlpha: 0,
              y: -16,
              duration: SWAP * 0.42,
              ease: "power1.in",
              stagger: 0.03,
              immediateRender: false,
            },
            at,
          );

        /* In: the new screenshot wipes up over the old one while the image
           inside rises to meet it, so the frame never shows a seam. */
        timeline
          .fromTo(
            panel.querySelector("[data-media]"),
            { clipPath: "inset(100% 0% 0% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: SWAP,
              ease: "power2.inOut",
              immediateRender: false,
            },
            at,
          )
          .fromTo(
            panel.querySelector("[data-media-inner]"),
            { yPercent: 8 },
            {
              yPercent: 0,
              duration: SWAP,
              ease: "power2.inOut",
              immediateRender: false,
            },
            at,
          )
          .fromTo(
            rolls(panel),
            { yPercent: ROLL },
            {
              yPercent: 0,
              duration: SWAP * 0.58,
              ease: "power3.out",
              stagger: 0.045,
              immediateRender: false,
            },
            at + SWAP * 0.44,
          )
          .fromTo(
            softs(panel),
            { autoAlpha: 0, y: 20 },
            {
              autoAlpha: 1,
              y: 0,
              duration: SWAP * 0.55,
              ease: "power2.out",
              stagger: 0.05,
              immediateRender: false,
            },
            at + SWAP * 0.5,
          );
      });

      return () => {
        triggerRef.current = null;
      };
    },
    { scope: rootRef, dependencies: [pinned], revertOnUpdate: true },
  );

  /* The index doubles as navigation: jump just far enough into a chapter's
     dwell that it has finished arriving. */
  const goToChapter = useCallback((index: number) => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const progress = (INTRO + index * STEP + DWELL * 0.3) / TIMELINE_LENGTH;
    window.scrollTo({
      top: trigger.start + (trigger.end - trigger.start) * progress,
      behavior: "smooth",
    });
  }, []);

  const gutter = pinned ? "px-8 lg:px-12 xl:px-16" : "px-6 sm:px-10";

  return (
    <section
      ref={rootRef}
      aria-labelledby="chapters-title"
      className={cn("relative", pinned && "z-10 mt-[-100svh] h-[300vh]")}
    >
      <div
        data-stage
        className={cn(
          pinned &&
            "sticky top-0 flex h-svh flex-col justify-center bg-[#F7EEE2]",
        )}
      >
        <div
          className={cn(
            "relative m-2 overflow-hidden rounded-[2.5rem] bg-[#183126] text-[#f3ecdd] sm:m-4 sm:rounded-[3.5rem]",
            pinned &&
              /* Capped and centred, leaving room above for the fixed site header. */
              "flex h-[min(calc(100svh-9rem),48rem)] flex-col",
          )}
        >
          <div data-intro className="absolute inset-0" aria-hidden="true">
            <EmberField />
          </div>
          <div
            data-intro
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to right, rgba(243,236,221,0.035) 0 1px, transparent 1px 12.5%)",
            }}
            aria-hidden="true"
          />

          {/* Running head */}
          <header
            data-intro
            className={cn(
              "relative flex flex-col items-start gap-3 border-b border-[#f3ecdd]/10 sm:flex-row sm:items-center sm:justify-between sm:gap-6",
              pinned ? "py-5" : "py-6",
              gutter,
            )}
          >
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
              <Eyebrow tone="dark">Tri poglavlja</Eyebrow>
              <h2
                id="chapters-title"
                className="text-sm font-medium tracking-[-0.01em] text-[#f3ecdd]/60"
              >
                Jedan sustav, tri navike koje nestanu iz vašeg dana.
              </h2>
            </div>

            {pinned ? (
              <p
                className="font-mono text-xs tracking-[0.22em] text-[#f3ecdd]/40"
                aria-hidden="true"
              >
                <span className="text-[#d86f3d]">
                  {chapters[active]?.number}
                </span>
                <span> / 0{chapters.length}</span>
              </p>
            ) : null}
          </header>

          {/* Spread */}
          <div className={cn("relative", pinned && "min-h-0 flex-1")}>
            {pinned ? (
              <div
                data-intro
                className="pointer-events-none absolute inset-y-0 left-[45%] w-px bg-[#f3ecdd]/10"
                aria-hidden="true"
              >
                <span
                  data-playhead
                  className="absolute inset-x-0 top-0 block h-24 bg-linear-to-b from-transparent via-[#d86f3d] to-transparent"
                />
              </div>
            ) : null}

            {chapters.map(
              (
                {
                  number,
                  label,
                  title,
                  accent,
                  description,
                  specs,
                  screenshot,
                  caption,
                },
                index,
              ) => (
                <article
                  key={number}
                  data-chapter
                  style={pinned ? { zIndex: index + 1 } : undefined}
                  className={cn(
                    "relative grid",
                    pinned
                      ? "absolute inset-0 grid-cols-[9fr_11fr] items-center"
                      : "gap-10 border-t border-[#f3ecdd]/10 px-6 py-14 first:border-t-0 sm:px-10 sm:py-16 md:grid-cols-2 md:items-center md:gap-12",
                    pinned && active !== index && "pointer-events-none",
                  )}
                >
                  <div
                    className={cn(
                      pinned && "pl-8 pr-8 lg:pl-12 lg:pr-10 xl:pl-16 xl:pr-14",
                    )}
                  >
                    <div className="my-[-0.25em] overflow-hidden py-[0.25em]">
                      <div data-roll className="flex items-center gap-4">
                        <span className="font-mono text-xs tracking-[0.2em] text-[#d86f3d]">
                          {number}
                        </span>
                        <span
                          className="h-px w-8 bg-[#f3ecdd]/25"
                          aria-hidden="true"
                        />
                        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#f3ecdd]/50">
                          {label}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-7 text-[clamp(2.3rem,min(3.6vw,6.4svh),4.1rem)] font-semibold leading-[0.98] tracking-[-0.055em]">
                      <span className="my-[-0.14em] block overflow-hidden py-[0.14em]">
                        <span data-roll className="block">
                          {title}
                        </span>
                      </span>
                      <span className="my-[-0.14em] block overflow-hidden py-[0.14em]">
                        <span
                          data-roll
                          className="block font-normal italic text-[#d86f3d]"
                        >
                          {accent}
                        </span>
                      </span>
                    </h3>

                    <p
                      data-soft
                      className="mt-6 max-w-[38ch] text-pretty text-[15px] leading-[1.75] text-[#f3ecdd]/70 lg:text-base lg:leading-6"
                    >
                      {description}
                    </p>

                    <ul
                      data-soft
                      className="mt-9 grid max-w-md gap-y-3 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-0"
                    >
                      {specs.map((spec) => (
                        <li
                          key={spec}
                          className="border-t border-[#f3ecdd]/20 pt-3 font-mono text-[10px] uppercase leading-normal tracking-[0.14em] text-[#f3ecdd]/60"
                        >
                          {spec}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* The screenshots carry the app's own #183126 shell, so
                      they need a light bezel to read on the dark panel. */}
                  <div
                    className={cn(
                      pinned && "pl-8 pr-8 lg:pl-10 lg:pr-12 xl:pl-14 xl:pr-16",
                    )}
                  >
                    <div
                      className={cn(
                        pinned &&
                          "ml-auto w-full max-w-[calc((min(100svh-9rem,48rem)-15rem)*1.74)]",
                      )}
                    >
                      <div
                        data-media
                        className="overflow-hidden rounded-[1.25rem] border border-[#f3ecdd]/15 bg-[#f3ecdd] p-1.5 sm:rounded-[1.75rem] sm:p-2"
                      >
                        <div
                          data-media-inner
                          className="overflow-hidden rounded-[0.9rem] sm:rounded-[1.35rem]"
                        >
                          <AppScreenshot
                            src={screenshot.src}
                            alt={screenshot.alt}
                            sizes="(max-width: 767px) 88vw, 46vw"
                          />
                        </div>
                      </div>
                      <p
                        data-soft
                        className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-[#f3ecdd]/50"
                      >
                        {caption}
                      </p>
                    </div>
                  </div>
                </article>
              ),
            )}
          </div>

          {/* Chapter index — progress and navigation in one row */}
          {pinned ? (
            <nav
              data-intro
              aria-label="Poglavlja"
              className={cn(
                "relative border-t border-[#f3ecdd]/10 py-6",
                gutter,
              )}
            >
              <ol className="grid grid-cols-3 gap-6 lg:gap-10">
                {chapters.map(({ number, label }, index) => (
                  <li key={number}>
                    <button
                      type="button"
                      onClick={() => goToChapter(index)}
                      aria-current={active === index ? "true" : undefined}
                      className="group block w-full rounded-sm text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d86f3d]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#183126]"
                    >
                      <span
                        className={cn(
                          "block h-[2px] w-full rounded-full transition-colors duration-500",
                          active === index
                            ? "bg-[#d86f3d]"
                            : "bg-[#f3ecdd]/15 group-hover:bg-[#f3ecdd]/35",
                        )}
                      />
                      <span className="mt-4 flex items-baseline gap-3">
                        <span
                          className={cn(
                            "font-mono text-[11px] transition-colors duration-500",
                            active === index
                              ? "text-[#d86f3d]"
                              : "text-[#f3ecdd]/35",
                          )}
                        >
                          {number}
                        </span>
                        <span
                          className={cn(
                            "text-sm tracking-[-0.01em] transition-colors duration-500",
                            active === index
                              ? "text-[#f3ecdd]"
                              : "text-[#f3ecdd]/50 group-hover:text-[#f3ecdd]/75",
                          )}
                        >
                          {label}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
        </div>
      </div>
    </section>
  );
}
