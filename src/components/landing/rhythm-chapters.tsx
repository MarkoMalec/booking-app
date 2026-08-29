"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { Eyebrow } from "~/components/landing/eyebrow";
import {
  BookingMockup,
  ClientsMockup,
  FrameChrome,
  TeamMockup,
} from "~/components/landing/mockups";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/* ------------------------------------------------------------------ */
/*  3. RhythmChapters — horizontal chapters in the dark shell          */
/* ------------------------------------------------------------------ */

const chapters = [
  {
    number: "01",
    eyebrow: "Online rezervacije",
    title: "Klijenti rezerviraju",
    accent: "sami.",
    description:
      "Usluga, osoba, termin — tri dodira, i prije nego što ste stigli pogledati mobitel. Vi za to vrijeme radite svoj posao.",
    chips: ["Booking widget", "24/7", "Bez poziva"],
    Mockup: BookingMockup,
    frameLabel: "Snimka aplikacije / widget",
    tilt: "lg:-rotate-2",
  },
  {
    number: "02",
    eyebrow: "Raspored tima",
    title: "Tim ostaje",
    accent: "usklađen.",
    description:
      "Svatko vidi svoje termine, nitko ne pita tko je u dva. Preklapanja se jednostavno ne mogu dogoditi.",
    chips: ["Radna vremena", "Pauze", "Godišnji"],
    Mockup: TeamMockup,
    frameLabel: "Snimka aplikacije / tim",
    tilt: "lg:rotate-2",
  },
  {
    number: "03",
    eyebrow: "Baza klijenata",
    title: "Svaki gost,",
    accent: "zapamćen.",
    description:
      "Povijest posjeta, omiljene usluge i bilješke spremne su prije nego što klijent uđe kroz vrata.",
    chips: ["Povijest posjeta", "Bilješke", "Podsjetnici"],
    Mockup: ClientsMockup,
    frameLabel: "Snimka aplikacije / klijenti",
    tilt: "lg:-rotate-2",
  },
];

export function RhythmChapters() {
  const rootRef = useRef<HTMLElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(`(min-width: 1024px) and ${MOTION_OK}`, () => {
        const track = trackRef.current!;
        const shell = shellRef.current!;

        gsap.to(track, {
          x: () => -(track.scrollWidth - shell.clientWidth),
          ease: "none",
          scrollTrigger: {
            trigger: rootRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });

        gsap.fromTo(
          "[data-chapter-progress]",
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: rootRef.current,
              start: "top top",
              end: "bottom bottom",
              scrub: 1,
            },
          },
        );
      });

      mm.add(`(max-width: 1023px) and ${MOTION_OK}`, () => {
        gsap.utils
          .toArray<HTMLElement>("[data-chapter-panel]")
          .forEach((panel) => {
            gsap.from(panel, {
              autoAlpha: 0,
              y: 48,
              duration: 0.9,
              ease: "power3.out",
              scrollTrigger: {
                trigger: panel,
                start: "top 80%",
                toggleActions: "play none none reverse",
              },
            });
          });
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-label="Tri poglavlja o Sloth sustavu"
      className="relative lg:h-[400vh]"
    >
      <div className="lg:sticky lg:top-0 lg:h-screen">
        <div
          ref={shellRef}
          className="relative m-2 overflow-hidden rounded-[2.5rem] bg-[#183126] text-[#f3ecdd] sm:m-4 sm:rounded-[4rem] lg:h-[calc(100vh-2rem)]"
        >
          <div
            className="pointer-events-none absolute -right-40 -top-40 h-[42rem] w-[42rem] rounded-full border border-[#f3ecdd]/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full border border-[#f3ecdd]/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute bottom-0 left-0 h-[42rem] w-[42rem] bg-[radial-gradient(circle,rgba(216,111,61,0.18),transparent_67%)]"
            aria-hidden="true"
          />

          <div
            ref={trackRef}
            className="flex flex-col will-change-transform lg:h-full lg:w-max lg:flex-row"
          >
            {chapters.map(
              ({
                number,
                eyebrow,
                title,
                accent,
                description,
                chips,
                Mockup,
                frameLabel,
                tilt,
              }) => (
                <article
                  key={number}
                  data-chapter-panel
                  className="relative flex w-full shrink-0 items-center px-6 py-16 sm:px-12 lg:h-full lg:w-[calc(100vw-2rem)] lg:px-24 lg:py-0"
                >
                  <span
                    className="pointer-events-none absolute -bottom-14 right-2 select-none text-[16rem] font-semibold leading-none tracking-[-0.08em] text-[#f3ecdd]/[0.05] lg:bottom-auto lg:right-10 lg:top-1/2 lg:-translate-y-1/2 lg:text-[34rem]"
                    aria-hidden="true"
                  >
                    {number}
                  </span>

                  <div className="relative grid w-full items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
                    <div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-sm text-[#d86f3d]">
                          {number}
                        </span>
                        <Eyebrow tone="dark">{eyebrow}</Eyebrow>
                      </div>
                      <h3 className="mt-7 max-w-[11ch] text-balance text-[clamp(2.8rem,5.2vw,5.6rem)] font-semibold leading-[0.92] tracking-[-0.06em]">
                        {title}
                        <span className="block font-normal italic text-[#d86f3d]">
                          {accent}
                        </span>
                      </h3>
                      <p className="mt-6 max-w-md text-lg leading-8 text-[#f3ecdd]/60">
                        {description}
                      </p>
                      <div className="mt-7 flex flex-wrap gap-2">
                        {chips.map((chip) => (
                          <span
                            key={chip}
                            className="rounded-full border border-[#f3ecdd]/15 bg-[#f3ecdd]/5 px-3.5 py-2 text-xs text-[#f3ecdd]/65 backdrop-blur-sm"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div
                      role="img"
                      aria-label={frameLabel}
                      className={`overflow-hidden rounded-[2rem] border border-[#f3ecdd]/15 bg-[#f3ecdd] shadow-[0_55px_130px_rgba(8,22,16,0.42)] sm:rounded-[3rem] ${tilt}`}
                    >
                      <FrameChrome label={frameLabel} />
                      <Mockup />
                    </div>
                  </div>
                </article>
              ),
            )}
          </div>

          <div
            className="absolute bottom-8 left-1/2 hidden h-[3px] w-44 -translate-x-1/2 overflow-hidden rounded-full bg-[#f3ecdd]/15 lg:block"
            aria-hidden="true"
          >
            <div
              data-chapter-progress
              className="h-full w-full origin-left rounded-full bg-[#d86f3d]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
