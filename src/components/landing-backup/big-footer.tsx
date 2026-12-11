"use client";

import Link from "next/link";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/* ------------------------------------------------------------------ */
/*  7. BigFooter — the wordmark rises out of the fold                  */
/* ------------------------------------------------------------------ */

export function BigFooter() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          "[data-footer-mark] [data-char]",
          { yPercent: 100 },
          {
            yPercent: 0,
            ease: "power2.out",
            stagger: 0.05,
            scrollTrigger: {
              trigger: "[data-footer-mark]",
              start: "top 96%",
              end: "bottom 88%",
              scrub: 1,
            },
          },
        );
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <footer ref={rootRef} className="relative overflow-hidden pt-16 sm:pt-24">
      <div className="container flex flex-col gap-8 border-t border-[#183126]/10 pt-10 text-sm text-[#183126]/55 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-[16rem] text-pretty leading-6">
          Rezervacije bez žurbe — za salone, barbere i studije koji vole miran
          dan.
        </p>
        <nav
          aria-label="Podnožje"
          className="flex flex-wrap gap-x-8 gap-y-3 font-medium"
        >
          {[
            { href: "/cijene", label: "Planovi" },
            { href: "/demo", label: "Demo" },
            { href: "/prijava", label: "Prijava" },
            { href: "/registracija", label: "Registracija" },
          ].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="transition-colors hover:text-[#183126]"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      <div
        data-footer-mark
        aria-hidden="true"
        className="container pointer-events-none mt-6 select-none overflow-hidden text-center leading-[0.78]"
      >
        <span className="whitespace-nowrap text-[clamp(6rem,24vw,24rem)] font-semibold tracking-[-0.06em] text-[#183126]">
          {"sloth".split("").map((char, index) => (
            <span
              key={index}
              data-char
              className="inline-block will-change-transform"
            >
              {char}
            </span>
          ))}
          <span
            data-char
            className="inline-block text-[#d86f3d] will-change-transform"
          >
            .
          </span>
        </span>
      </div>

      <div className="container flex flex-col items-center justify-between gap-2 pb-6 pt-4 text-xs text-[#183126]/40 sm:flex-row">
        <p>© {new Date().getFullYear()} sloth. Sva prava pridržana.</p>
        <p>Polako, sigurno, bez žurbe.</p>
      </div>
    </footer>
  );
}
