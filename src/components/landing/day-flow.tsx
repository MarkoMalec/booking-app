"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { Eyebrow } from "~/components/landing/eyebrow";
import { TitleH2 } from "~/components/ui/title-h2";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/* ------------------------------------------------------------------ */
/*  4. DayFlow — one salon day drawn down an orange line               */
/* ------------------------------------------------------------------ */

const dayEvents = [
  {
    time: "09:00",
    title: "Gel nokti · Ana",
    note: "Rezervirano sinoć u 23:41 — dok ste spavali.",
    tone: "border-[#d86f3d]/20 bg-[#d86f3d]/15",
  },
  {
    time: "11:30",
    title: "Šišanje · Marko",
    note: "Novi klijent. Pronašao vas je online, sam.",
    tone: "border-[#9ab9ae]/40 bg-[#9ab9ae]/25",
  },
  {
    time: "14:00",
    title: "Termin pomaknut",
    note: "Iva je pomaknula termin. Raspored se složio sam.",
    tone: "border-[#183126]/15 bg-[#183126]/[0.07]",
  },
  {
    time: "17:30",
    title: "Podsjetnici poslani",
    note: "Nitko nije zaboravio. Nitko nije morao zvati.",
    tone: "border-[#d86f3d]/20 bg-[#d86f3d]/15",
  },
  {
    time: "20:00",
    title: "Dan je gotov",
    note: "Sutra je već popunjeno. Laku noć.",
    tone: "border-[#9ab9ae]/40 bg-[#9ab9ae]/25",
  },
];

export function DayFlow() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          "[data-day-line]",
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: "[data-day-list]",
              start: "top 72%",
              end: "bottom 55%",
              scrub: 1,
            },
          },
        );

        gsap.utils.toArray<HTMLElement>("[data-day-event]").forEach((item) => {
          gsap.from(item, {
            autoAlpha: 0,
            y: 56,
            duration: 0.9,
            ease: "power3.out",
            scrollTrigger: {
              trigger: item,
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
      aria-labelledby="dayflow-title"
      className="relative overflow-hidden py-28 sm:py-36 lg:py-44"
    >
      <div
        className="pointer-events-none absolute left-1/2 top-24 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[#9ab9ae]/20 blur-[120px]"
        aria-hidden="true"
      />

      <div className="container relative">
        <div className="mx-auto max-w-4xl text-center">
          <Eyebrow>Jedan dan sa sloth.</Eyebrow>
          <TitleH2
            id="dayflow-title"
            className="mx-auto mt-7 max-w-[12ch] text-balance text-[clamp(3rem,6vw,6.4rem)] font-semibold leading-[0.9] tracking-[-0.065em] text-[#183126]"
          >
            Dok vi radite,
            <span className="block font-normal italic text-[#d86f3d]">
              raspored se slaže.
            </span>
          </TitleH2>
        </div>

        <div
          data-day-list
          className="relative mx-auto mt-20 max-w-4xl sm:mt-28"
        >
          <div
            data-day-line
            className="absolute bottom-4 left-[1.15rem] top-4 w-1.5 origin-top rounded-full bg-[#d86f3d] sm:left-1/2 sm:-translate-x-1/2"
            aria-hidden="true"
          />
          <div
            className="absolute bottom-4 left-[1.15rem] top-4 -z-10 w-1.5 rounded-full bg-[#183126]/10 sm:left-1/2 sm:-translate-x-1/2"
            aria-hidden="true"
          />

          <ol className="space-y-14 sm:space-y-20">
            {dayEvents.map((event, index) => {
              const onLeft = index % 2 === 0;
              return (
                <li
                  key={event.time}
                  data-day-event
                  className="relative grid grid-cols-[3rem_1fr] items-center gap-4 sm:grid-cols-2 sm:gap-0"
                >
                  <span
                    className="absolute left-[1.15rem] top-1/2 z-10 h-4 w-4 -translate-x-[0.33rem] -translate-y-1/2 rounded-full border-[3px] border-[#f3ecdd] bg-[#d86f3d] sm:left-1/2 sm:-translate-x-1/2"
                    aria-hidden="true"
                  />
                  <div
                    className={`col-start-2 ${
                      onLeft
                        ? "sm:col-start-1 sm:row-start-1 sm:pr-14 sm:text-right"
                        : "sm:col-start-2 sm:row-start-1 sm:pl-14"
                    }`}
                  >
                    <div
                      className={`inline-block w-full max-w-md rounded-3xl border p-5 backdrop-blur-sm sm:p-6 ${event.tone} ${
                        onLeft ? "sm:text-right" : ""
                      }`}
                    >
                      <span className="inline-flex rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#183126]/60">
                        {event.time}
                      </span>
                      <p className="mt-3 text-xl font-semibold tracking-[-0.03em] text-[#183126]">
                        {event.title}
                      </p>
                      <p className="mt-1.5 leading-7 text-[#183126]/55">
                        {event.note}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
