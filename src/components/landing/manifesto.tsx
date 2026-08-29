"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/* ------------------------------------------------------------------ */
/*  5. Manifesto — character-by-character scrubbed statement           */
/* ------------------------------------------------------------------ */

const MANIFESTO_TEXT =
  "Dobar raspored ne nastaje u žurbi. Nastaje kad se termini, tim i klijenti slože sami — polako, sigurno, bez ijedne propuštene rezervacije.";

export function Manifesto() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const text = rootRef.current?.querySelector<HTMLElement>(
          "[data-manifesto-text]",
        );
        if (!text) return;

        const split = new SplitText(text, {
          type: "words,chars",
          tag: "span",
          wordsClass: "manifesto-word",
          charsClass: "manifesto-char",
        });

        split.chars.forEach((character) => {
          character.setAttribute("aria-hidden", "true");
        });

        gsap.set(split.chars, { opacity: 0.12 });

        gsap.fromTo(
          split.chars,
          { opacity: 0.12 },
          {
            opacity: 1,
            duration: 0.7,
            ease: "none",
            stagger: {
              each: 0.24,
              from: "start",
            },
            scrollTrigger: {
              trigger: text,
              start: "top 78%",
              end: "center 42%",
              scrub: 1.65,
              invalidateOnRefresh: true,
            },
          },
        );

        gsap.utils
          .toArray<HTMLElement>("[data-manifesto-stat]")
          .forEach((stat, index) => {
            gsap.from(stat, {
              autoAlpha: 0,
              y: 40,
              duration: 0.8,
              delay: index * 0.12,
              ease: "power3.out",
              scrollTrigger: {
                trigger: stat,
                start: "top 88%",
                toggleActions: "play none none reverse",
              },
            });
          });

        return () => split.revert();
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="manifesto-title"
      className="sm:pt-22 relative overflow-hidden pb-2 pt-16"
    >
      {/* <div
        className="pointer-events-none absolute -left-48 bottom-0 h-[34rem] w-[34rem] rounded-full bg-[#9ab9ae]/25 blur-[130px]"
        aria-hidden="true"
      /> */}

      <div className="container relative">
        <h2 id="manifesto-title" className="sr-only">
          Zašto sloth radi polako
        </h2>
        <p
          data-manifesto-text
          aria-label={MANIFESTO_TEXT}
          className="mx-auto max-w-5xl text-balance text-center text-[clamp(1.9rem,4.2vw,3.9rem)] font-semibold leading-[1.18] tracking-[-0.045em] text-[#183126]"
        >
          Dobar raspored ne nastaje u žurbi. Nastaje kad se termini, tim i
          klijenti slože{" "}
          <span className="font-normal italic text-[#d86f3d]">sami</span> —{" "}
          <span className="font-normal italic text-[#d86f3d]">
            polako, sigurno,
          </span>{" "}
          bez ijedne propuštene rezervacije.
        </p>
      </div>
    </section>
  );
}
