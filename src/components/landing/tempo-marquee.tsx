"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/* ------------------------------------------------------------------ */
/*  1. TempoMarquee — velocity-skewed type ribbon                      */
/* ------------------------------------------------------------------ */

const marqueeWords = ["rezervacije", "raspored", "tim", "klijenti", "mir"];

function MarqueeRow({ outlined }: { outlined: boolean }) {
  return (
    <div
      data-marquee-row
      className="flex w-max items-center whitespace-nowrap will-change-transform"
    >
      {Array.from({ length: 4 }).map((_, copy) => (
        <div key={copy} className="flex items-center" aria-hidden={copy > 0}>
          {marqueeWords.map((word) => (
            <span key={word} className="flex items-center">
              <span
                className={`px-5 text-[clamp(3.4rem,8vw,7.5rem)] font-semibold leading-none tracking-[-0.05em] sm:px-8 ${
                  outlined ? "text-transparent" : "text-[#183126]"
                }`}
                style={
                  outlined
                    ? { WebkitTextStroke: "1.5px rgba(24,49,38,0.3)" }
                    : undefined
                }
              >
                {word}
              </span>
              <span
                className="h-3 w-3 rounded-full bg-[#d86f3d] sm:h-4 sm:w-4"
                aria-hidden="true"
              />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function TempoMarquee() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const rows = gsap.utils.toArray<HTMLElement>("[data-marquee-row]");
        const loops = rows.map((row, index) =>
          index % 2 === 0
            ? gsap.to(row, {
                xPercent: -25,
                ease: "none",
                duration: 42,
                repeat: -1,
              })
            : gsap.fromTo(
                row,
                { xPercent: -25 },
                { xPercent: 0, ease: "none", duration: 42, repeat: -1 },
              ),
        );

        // Scroll velocity leans the ribbon and speeds it up; quickTo keeps one
        // live tween chasing the target so it follows the scroll without jumps.
        const skewed = rootRef.current!.querySelector("[data-marquee-skew]");
        const state = { speed: 1 };
        const clampSkew = gsap.utils.clamp(-12, 12);
        const skewTo = gsap.quickTo(skewed, "skewX", {
          duration: 0.5,
          ease: "power3",
        });
        const speedTo = gsap.quickTo(state, "speed", {
          duration: 0.6,
          ease: "power3",
          onUpdate: () => {
            for (const loop of loops) loop.timeScale(state.speed);
          },
        });
        // onUpdate stops firing when scrolling stops, so settle explicitly.
        const settle = gsap
          .delayedCall(0.12, () => {
            skewTo(0);
            speedTo(1);
          })
          .pause();

        const trigger = ScrollTrigger.create({
          onUpdate: (self) => {
            const velocity = self.getVelocity();
            skewTo(clampSkew(velocity / -120));
            speedTo(1 + Math.min(Math.abs(velocity) / 400, 6));
            settle.restart(true);
          },
        });

        return () => {
          trigger.kill();
          settle.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-hidden="true"
      className="relative -mb-6 -mt-12 overflow-hidden pb-14 pt-4 sm:mt-0 sm:pb-20 sm:pt-6"
    >
      <div
        data-marquee-skew
        className="-rotate-2 scale-[1.04] space-y-5 will-change-transform sm:space-y-7"
      >
        <MarqueeRow outlined={false} />
        <MarqueeRow outlined />
      </div>
    </section>
  );
}
