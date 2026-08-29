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
                className={`px-5 text-[clamp(2.6rem,6vw,5.5rem)] font-semibold leading-none tracking-[-0.05em] sm:px-8 ${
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
        rows.forEach((row, index) => {
          if (index % 2 === 0) {
            gsap.to(row, {
              xPercent: -25,
              ease: "none",
              duration: 42,
              repeat: -1,
            });
          } else {
            gsap.fromTo(
              row,
              { xPercent: -25 },
              { xPercent: 0, ease: "none", duration: 42, repeat: -1 },
            );
          }
        });

        // Scroll velocity leans the whole ribbon, then it settles back.
        const skewed = rootRef.current!.querySelector("[data-marquee-skew]");
        const proxy = { skew: 0 };
        const clampSkew = gsap.utils.clamp(-6, 6);
        const setSkew = gsap.quickSetter(skewed, "skewX", "deg") as (
          value: number,
        ) => void;

        const trigger = ScrollTrigger.create({
          onUpdate: (self) => {
            const skew = clampSkew(self.getVelocity() / -350);
            if (Math.abs(skew) > Math.abs(proxy.skew)) {
              proxy.skew = skew;
              gsap.to(proxy, {
                skew: 0,
                duration: 0.9,
                ease: "power3",
                overwrite: true,
                onUpdate: () => setSkew(proxy.skew),
              });
            }
          },
        });

        return () => trigger.kill();
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-hidden="true"
      className="relative -my-6 overflow-hidden py-14 sm:py-20"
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
