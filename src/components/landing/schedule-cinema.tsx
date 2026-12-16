"use client";

import Image from "next/image";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const bookings = [
  ["08:00", "Šišanje", "bg-[#d6e1d6]"],
  ["08:00", "Manikura", "bg-[#f4d0b4]"],
  ["08:30", "Masaža", "bg-[#e2dcea]"],
  ["09:00", "Fen frizura", "bg-[#f2d6c6]"],
  ["09:00", "Gel nokti", "bg-[#d86f3d] text-white"],
  ["09:30", "Obrve", "bg-[#c6dbd3]"],
  ["10:00", "Pramenovi", "bg-[#c6dbd3]"],
  ["10:30", "Pedikura", "bg-[#e2dcea]"],
  ["10:30", "Trepavice", "bg-[#f4d0b4]"],
];

export function ScheduleCinema() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        "(prefers-reduced-motion: no-preference) and (min-height: 540px)",
        () => {
          const section = root.current!;
          const letter = section.querySelector<HTMLElement>("[data-o]")!;
          const slot =
            section.querySelector<HTMLElement>("[data-slot-center]")!;
          // The appointment itself draws the opening O. Measure its placeholder
          // at rest, including the word's translation and the type's baseline.
          const measure = () => {
            const from = letter.getBoundingClientRect();
            const to = slot.parentElement!.getBoundingClientRect();
            return {
              x: from.left - to.left + (from.width - to.width) / 2,
              y: from.top - to.top + (from.height - to.height) / 2,
              diameter: from.width,
              stroke: getComputedStyle(letter).borderTopWidth,
              width: to.width,
              height: to.height,
            };
          };
          gsap.set("[data-word]", { x: "0.37em" });
          gsap.set(letter, { opacity: 0 });
          let bounds = measure();
          const tl = gsap.timeline({
            defaults: { ease: "power3.inOut" },
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.38,
              onRefresh: (self) => {
                // Recalculate the morph after a rotation or a font load.
                self.animation?.progress(0);
                bounds = measure();
                for (const tween of gsap.getTweensOf(slot)) tween.invalidate();
                self.animation?.progress(self.progress);
              },
            },
          });
          gsap.set("[data-late], [data-friend], [data-payoff]", {
            autoAlpha: 0,
          });
          gsap.set("[data-grid]", { visibility: "visible" });
          tl.fromTo(
            "[data-left]",
            { x: 0, autoAlpha: 1 },
            { x: "-0.55em", autoAlpha: 0, duration: 0.6 },
            0.12,
          )
            .fromTo(
              "[data-right]",
              { x: 0, autoAlpha: 1 },
              { x: "0.37em", autoAlpha: 0, duration: 0.6 },
              0.12,
            )
            .fromTo(
              slot,
              {
                x: () => bounds.x,
                y: () => bounds.y,
                width: () => bounds.diameter,
                height: () => bounds.diameter,
                borderRadius: "50%",
                borderWidth: () => bounds.stroke,
                backgroundColor: "transparent",
              },
              {
                x: 0,
                y: 0,
                width: () => bounds.width,
                height: () => bounds.height,
                borderRadius: "16px",
                borderWidth: 0,
                backgroundColor: "#d86f3d",
                duration: 0.7,
                immediateRender: true,
              },
              0.15,
            )
            .from("[data-service]", { opacity: 0, duration: 0.24 }, 0.61)
            .from(
              "[data-other]",
              {
                autoAlpha: 0,
                scale: 0.76,
                y: 35,
                stagger: { each: 0.055, from: "center" },
                duration: 0.45,
                ease: "power3.out",
              },
              0.65,
            )
            .to(
              "[data-grid]",
              { scale: 0.84, autoAlpha: 0, duration: 0.48 },
              1.76,
            )
            .set("[data-word]", { x: "-0.26em" }, 1.89)
            .set("[data-left],[data-right]", { x: 0, autoAlpha: 1 }, 1.89)
            .set(letter, { opacity: 1 }, 1.89)
            .fromTo(
              "[data-word]",
              { scale: 0.72, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.5, immediateRender: false },
              1.89,
            )
            .fromTo(
              "[data-late]",
              { yPercent: -45 },
              {
                yPercent: 0,
                autoAlpha: 1,
                duration: 0.5,
                ease: "back.out(1.55)",
              },
              2.22,
            )
            .fromTo(
              "[data-friend]",
              { yPercent: 32, rotation: -14 },
              {
                yPercent: 0,
                rotation: 0,
                autoAlpha: 1,
                duration: 0.5,
                ease: "power3.out",
              },
              2.48,
            )
            .to("[data-intro]", { opacity: 0, duration: 0.25 }, 1.88)
            .to("[data-payoff]", { autoAlpha: 1, duration: 0.4 }, 2.25)
            .to({}, { duration: 0.42 });
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );
  return (
    <section
      ref={root}
      id="mogucnosti"
      className="relative text-[#183126] motion-safe:[@media(min-height:540px)]:h-[270svh]"
    >
      <div className="sticky top-0 grid h-svh min-h-[30rem] place-items-center overflow-hidden">
        <h2 className="absolute top-[15%] text-center text-[clamp(1.65rem,min(4.4vw,6.6svh),4.2rem)] leading-none font-semibold tracking-[-0.06em]">
          Jedan slot. Dva slota.
          <span className="mt-1 block font-normal text-[#d86f3d] italic">
            I odjednom, cijeli dan.
          </span>
        </h2>
        <div
          aria-hidden="true"
          data-word
          className="relative right-[0.2em] flex w-full items-baseline justify-center text-[min(30vw,36svh)] leading-none font-semibold tracking-[-0.085em] motion-safe:[@media(min-height:540px)]:right-0"
        >
          <span data-left>sl</span>
          <span
            data-o
            className="ml-[0.046em] inline-block size-[0.565em] translate-y-[0.008em] rounded-full border-[0.136em] border-[#d86f3d]"
          />
          <span data-right>t</span>
          <span data-late className="relative ml-[0.03em]">
            h<span className="text-[#d86f3d]">.</span>
            <Image
              data-friend
              src="/assets/sloth-motion/30.webp"
              width={1280}
              height={1920}
              alt=""
              sizes="(max-width: 720px) 18vw, 160px"
              className="absolute bottom-[0.12em] left-[0.75em] w-[0.61em] max-w-none"
            />
          </span>
        </div>
        <div
          aria-hidden="true"
          data-grid
          className="invisible absolute grid w-[min(92vw,86svh,56rem)] auto-rows-[min(10svh,7rem)] grid-cols-3 gap-1.5 sm:gap-3"
        >
          {bookings.map(([time, service, tone], i) => (
            <div key={service} className="relative grid place-items-center">
              <div
                data-other={i !== 4 ? "" : undefined}
                data-slot-center={i === 4 ? "" : undefined}
                className={`absolute flex size-full flex-col justify-center rounded-2xl border-[#d86f3d] ${tone}`}
              >
                <div
                  className="px-[min(2vw,1.4rem)]"
                  data-service={i === 4 ? "" : undefined}
                >
                  <span className="block text-[clamp(0.7rem,1.6svh,1rem)] opacity-80">
                    {time}
                    {i === 4 ? " · Ana" : ""}
                  </span>
                  <span className="text-[clamp(0.78rem,min(3.55vw,2.7svh),1.7rem)] font-semibold tracking-tight">
                    {service}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="absolute inset-x-5 top-[75%] text-center text-[clamp(1rem,1.6vw,1.35rem)] leading-snug tracking-tight">
          <p
            data-intro
            className="absolute inset-x-0 hidden motion-safe:[@media(min-height:540px)]:block"
          >
            Vodite salon? Svaki termin ima svoje mjesto.
          </p>
          <p data-payoff>
            Sloth slaže termine dok vi radite
            <br /> ono što volite.
          </p>
        </div>
      </div>
    </section>
  );
}
