"use client";

import { useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CalendarDays, Check, Clock3, MoonStar, Sunrise } from "lucide-react";
import { Card } from "~/components/ui/card";
import styles from "./overnight.module.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const moments = [
  {
    time: "23:41",
    title: "Vi spavate.",
    accent: "Ana rezervira.",
    note: "Ana bira gel nokte za sutra u devet. Ne mora čekati da otvorite salon.",
    label: "Odabir termina",
    icon: MoonStar,
  },
  {
    time: "23:42",
    title: "Jedan poziv",
    accent: "manje.",
    note: "Ana ima potvrdu, a vaš tim već vidi rezervaciju u rasporedu.",
    label: "Raspored tima",
    icon: MoonStar,
  },
  {
    time: "08:00",
    title: "Dobro jutro.",
    accent: "Sve je spremno.",
    note: "Uz prvu kavu vidite tko dolazi, na koji tretman i koliko traje.",
    label: "Prvi termin danas",
    icon: Sunrise,
  },
];

function Booking({ step }: { step: number }) {
  return (
    <Card className="relative w-full p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 text-sm font-semibold tracking-tight sm:text-base">
        <span className="flex items-center gap-2">
          <CalendarDays size={18} />
          {moments[step]?.label}
        </span>
        <span className="text-sm font-normal opacity-70">
          {step === 2 ? "Danas" : "Sutra"}
        </span>
      </div>
      {step === 0 ? (
        <>
          <p className="my-4 flex items-center justify-between border-t pt-4 text-lg font-semibold">
            Gel nokti{" "}
            <span className="flex items-center gap-1.5 text-sm font-normal">
              <Clock3 size={15} />
              60 min
            </span>
          </p>
          <div className="grid grid-cols-3 gap-2 text-center text-sm font-semibold">
            {["09:00", "10:30", "13:00"].map((time, i) => (
              <span
                key={time}
                data-choice={i === 0 ? "" : undefined}
                className={`flex items-center justify-center gap-1 rounded-xl py-3 ${i === 0 ? "bg-[#d86f3d] text-white" : "bg-[#f3ede4]"}`}
              >
                {i === 0 && <Check size={15} />} {time}
              </span>
            ))}
          </div>
        </>
      ) : step === 1 ? (
        <div className="mt-4 grid grid-cols-[auto_1fr_1fr] gap-2 text-xs">
          <span />
          <span>Petra</span>
          <span>Mia</span>
          <div className="flex flex-col justify-between opacity-70">
            <span>09:00</span>
            <span>10:00</span>
          </div>
          <div
            data-booked
            className="rounded-lg border-l-4 border-[#d86f3d] bg-[#f9ddc9] p-3"
          >
            <strong className="block text-base">Ana</strong>Gel nokti
          </div>
          <div className="rounded-lg border-l-4 border-[#7aa596] bg-[#dbe8df] p-3">
            <strong className="block text-base">Lea</strong>Manikura
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-4 border-t pt-4">
          <div className="text-3xl font-semibold tracking-tighter">09:00</div>
          <div className="border-l-4 border-[#d86f3d] pl-3">
            <strong className="text-lg">Ana</strong>
            <p className="text-sm">Gel nokti · 60 min</p>
          </div>
          <Check className="ml-auto" size={20} />
        </div>
      )}
    </Card>
  );
}

export function RhythmChapters() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        "(prefers-reduced-motion: no-preference) and (min-height: 680px) and (min-width: 350px)",
        () => {
          const section = root.current!;
          const scenes = section.querySelectorAll<HTMLElement>("[data-scene]");
          const tl = gsap.timeline({
            defaults: { ease: "power2.inOut" },
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.28,
            },
          });
          // A slow upward drift continues through the reading pauses and
          // settles exactly on the timeline seam as the sticky frame releases.
          tl.fromTo(
            "[data-frame]",
            { y: "3svh" },
            { y: "0svh", duration: 4, ease: "none" },
            0,
          )
            // Both bodies follow the same direction across the sky. The
            // responsive frame supplies the radii, independent of disc size.
            .fromTo(
              "[data-moon]",
              { "--angle": "0deg" },
              { "--angle": "180deg", duration: 2.72, ease: "none" },
              0,
            )
            .to("[data-moon]", { opacity: 0, duration: 0.55 }, 2.1)
            .to(
              "[data-stars]",
              { xPercent: -14, yPercent: 8, duration: 2.9, ease: "none" },
              0,
            )
            .fromTo(
              "[data-dust]",
              { xPercent: 0, yPercent: 0 },
              { xPercent: -23, yPercent: -22, duration: 4, ease: "none" },
              0,
            )
            .fromTo(
              "[data-sleeper]",
              { yPercent: 4 },
              { yPercent: -3, duration: 2.9, ease: "none" },
              0,
            )
            .from(
              "[data-choice]",
              {
                scale: 0.88,
                backgroundColor: "#f3ede4",
                color: "#183126",
                duration: 0.36,
              },
              0.12,
            );
          scenes.forEach((scene, i) => {
            if (!i) return;
            const at = i * 1.35 - 0.44;
            tl.to(
              scenes[i - 1]!,
              { opacity: 0, y: -34, duration: 0.4 },
              at,
            ).fromTo(
              scene,
              { opacity: 0, y: 40 },
              { opacity: 1, y: 0, duration: 0.36 },
              at + 0.075,
            );
          });
          tl.from(
            "[data-booked]",
            {
              y: -18,
              scale: 0.8,
              opacity: 0,
              duration: 0.38,
              ease: "back.out(1.6)",
            },
            1.18,
          )
            .to("#night-title", { opacity: 0, duration: 0.45 }, 2.1)
            .to("[data-night]", { opacity: 0, duration: 0.45 }, 2.62)
            .to("[data-dawn]", { opacity: 1, duration: 0.9 }, 2.07)
            .to("[data-stars]", { opacity: 0, duration: 0.85 }, 2.02)
            .to("[data-sleeper]", { xPercent: 105, duration: 0.9 }, 2.06)
            .fromTo(
              "[data-sun]",
              { "--angle": "0deg" },
              { "--angle": "94deg", duration: 1.75, ease: "none" },
              2.25,
            )
            .to("[data-sun]", { opacity: 1, duration: 0.48 }, 2.36)
            .fromTo(
              "[data-awake]",
              { opacity: 0, yPercent: 18 },
              { opacity: 1, yPercent: 0, duration: 0.58 },
              2.83,
            )
            .fromTo(
              "[data-thread]",
              { clipPath: "inset(-5% -5% 100% -5%)" },
              { clipPath: "inset(-5% -5% -5% -5%)", duration: 0.65 },
              3.2,
            );
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );
  return (
    <section ref={root} className={styles.story} aria-labelledby="night-title">
      <div className={styles.stage}>
        <div data-frame className={styles.frame}>
          <div data-night className={styles.night} />
          <div data-dawn className={styles.dawn} />
          <div data-moon className={styles.moon} />
          <div data-sun className={styles.sun} />
          <div aria-hidden="true" className={styles.sky}>
            <div data-stars className={styles.stars}>
              {Array.from({ length: 68 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    left: `${(i * 67) % 99}%`,
                    top: `${(i * i * 31 + 13 * i) % 97}%`,
                    opacity: 0.28 + (i % 5) * 0.13,
                  }}
                >
                  {i % 8 === 0 ? "✦" : "·"}
                </span>
              ))}
            </div>
            <div data-dust className={styles.dust}>
              {Array.from({ length: 48 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    left: `${(i * 41 + 5) % 101}%`,
                    top: `${(i * 73 + 17) % 103}%`,
                    opacity: 0.34 + (i % 4) * 0.17,
                    width: 2 + (i % 4),
                  }}
                />
              ))}
            </div>
          </div>
          <h2 id="night-title" className={styles.heading}>
            Neki rade i dok spavaju. <em>Sloth, na primjer.</em>
          </h2>
          <div data-sleeper className={styles.sleeper}>
            <Image
              src="/assets/sloth-poses/sleeping.webp"
              width={1766}
              height={875}
              sizes="(max-width: 760px) 90vw, 52vw"
              alt="Sloth mirno spava na grani."
            />
          </div>
          <div data-awake className={styles.awake}>
            <Image
              src="/assets/sloth-motion/30.webp"
              width={1280}
              height={1920}
              alt=""
              sizes="(max-width: 849px) 40vw, 25vw"
            />
          </div>
          <svg
            aria-hidden="true"
            data-thread
            className={styles.thread}
            viewBox="0 0 300 100"
            preserveAspectRatio="none"
          >
            <path
              d="M296 0 C296 62 120 40 0 100"
              vectorEffect="non-scaling-stroke"
              fill="none"
              stroke="#d86f3d"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          <div className={styles.scenes}>
            {moments.map(({ time, title, accent, note, icon: Icon }, i) => (
              <article data-scene className={styles.scene} key={time}>
                <div className={styles.copy}>
                  <time className="mb-3 flex items-center gap-2 font-medium tracking-wide sm:mb-5 sm:text-xl">
                    <Icon aria-hidden="true" size={21} />
                    {time}
                  </time>
                  <h3>
                    {title}
                    <em>{accent}</em>
                  </h3>
                  <p>{note}</p>
                </div>
                <div className={styles.preview}>
                  <Booking step={i} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
