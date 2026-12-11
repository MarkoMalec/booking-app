"use client";

import Link from "next/link";
import { ArrowUpRight, Sparkles, UsersRound } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

import { TitleH2 } from "~/components/ui/title-h2";

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

function Magnetic({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const element = ref.current;
      if (!element) return;

      const media = gsap.matchMedia();
      media.add(`(pointer: fine) and ${MOTION_OK}`, () => {
        const xTo = gsap.quickTo(element, "x", {
          duration: 0.8,
          ease: "elastic.out(1,0.4)",
        });
        const yTo = gsap.quickTo(element, "y", {
          duration: 0.8,
          ease: "elastic.out(1,0.4)",
        });

        const handlePointerMove = (event: PointerEvent) => {
          const rect = element.getBoundingClientRect();
          xTo((event.clientX - rect.left - rect.width / 2) * 0.32);
          yTo((event.clientY - rect.top - rect.height / 2) * 0.32);
        };
        const handlePointerLeave = () => {
          xTo(0);
          yTo(0);
        };

        element.addEventListener("pointermove", handlePointerMove);
        element.addEventListener("pointerleave", handlePointerLeave);

        return () => {
          element.removeEventListener("pointermove", handlePointerMove);
          element.removeEventListener("pointerleave", handlePointerLeave);
        };
      });

      return () => media.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className="inline-flex will-change-transform">
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  6. FinalCall — orange panel, char reveal, rotating badge           */
/* ------------------------------------------------------------------ */

export function FinalCall() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.to("[data-cta-badge]", {
          rotation: 360,
          duration: 22,
          ease: "none",
          repeat: -1,
        });
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="cta-title"
      className="relative mx-2 overflow-hidden rounded-[2.5rem] bg-[#d86f3d] text-white sm:mx-4 sm:rounded-[4.5rem]"
    >
      <div
        className="pointer-events-none absolute -right-24 top-1/2 h-[32rem] w-[32rem] -translate-y-1/2 rounded-full border border-white/15"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-5 top-1/2 h-[20rem] w-[20rem] -translate-y-1/2 rounded-full border border-white/15"
        aria-hidden="true"
      />

      <Link
        href="/demo"
        aria-label="Zatraži demo"
        className="group absolute right-8 top-8 z-10 hidden h-32 w-32 sm:block lg:right-14 lg:top-12 lg:h-40 lg:w-40"
      >
        <svg
          data-cta-badge
          viewBox="0 0 200 200"
          className="h-full w-full will-change-transform"
          aria-hidden="true"
        >
          <defs>
            <path
              id="cta-badge-circle"
              d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0"
            />
          </defs>
          <text
            className="fill-white/75 text-[14.5px] font-semibold uppercase"
            style={{ letterSpacing: "0.3em" }}
          >
            <textPath href="#cta-badge-circle">
              bez žurbe · bez stresa · bez papira · bez žurbe · bez stresa ·
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-white/15 backdrop-blur-sm transition-colors group-hover:bg-white/25 lg:h-16 lg:w-16">
            <ArrowUpRight className="h-6 w-6 text-white" aria-hidden="true" />
          </span>
        </span>
      </Link>

      <div className="container relative py-20 sm:py-28 lg:py-36">
        <div className="grid items-end gap-12 lg:grid-cols-[1fr_auto]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-white/70 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Vaš raspored može mirnije
            </span>
            <TitleH2
              id="cta-title"
              className="mt-7 max-w-[10ch] text-balance text-[clamp(3.2rem,6.4vw,7rem)] font-semibold leading-[0.92] tracking-[-0.07em]"
            >
              Pogledajte Sloth u pokretu.
            </TitleH2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:pb-3">
            <Magnetic>
              <Link
                href="/demo"
                className="group inline-flex w-full items-center justify-center gap-3 whitespace-nowrap rounded-full bg-[#183126] px-6 py-3.5 font-medium text-white transition-transform hover:-translate-y-0.5 sm:w-auto"
              >
                Zatraži demo
                <ArrowUpRight
                  className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Magnetic>
            <Magnetic>
              <Link
                href="/cijene"
                className="inline-flex w-full items-center justify-center whitespace-nowrap rounded-full border border-white/30 bg-white/10 px-6 py-3.5 font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:w-auto"
              >
                Pogledaj planove
              </Link>
            </Magnetic>
          </div>
        </div>

        <div className="mt-14 flex items-center gap-4 text-sm text-white/60 sm:mt-20">
          <UsersRound className="h-4 w-4" aria-hidden="true" />
          Saloni, barberi i studiji koji su prestali dizati slušalicu.
        </div>
      </div>
    </section>
  );
}
