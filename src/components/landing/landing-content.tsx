"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarCheck2,
  Check,
  Clock3,
  MousePointer2,
  Sparkles,
  UsersRound,
  WandSparkles,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 34 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-12%" }}
      transition={{ duration: 0.85, delay, ease }}
    >
      {children}
    </motion.div>
  );
}

function FrameChrome({ label }: { label: string }) {
  return (
    <div className="flex h-11 items-center justify-between border-b border-[#183126]/10 px-4 sm:px-5">
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-[#d86f3d]" />
        <span className="h-2 w-2 rounded-full bg-[#183126]/20" />
        <span className="h-2 w-2 rounded-full bg-[#9ab9ae]" />
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/45">
        {label}
      </span>
    </div>
  );
}

function SchedulePlaceholder() {
  const days = ["Pon", "Uto", "Sri", "Čet", "Pet"];
  const appointments = [
    { day: 0, top: "18%", height: "23%", tone: "orange" },
    { day: 1, top: "46%", height: "18%", tone: "sage" },
    { day: 2, top: "24%", height: "31%", tone: "green" },
    { day: 3, top: "60%", height: "20%", tone: "orange" },
    { day: 4, top: "34%", height: "24%", tone: "sage" },
  ] as const;

  const appointmentTone = {
    orange: "border-[#d86f3d]/20 bg-[#d86f3d]/18",
    sage: "border-[#9ab9ae]/35 bg-[#9ab9ae]/28",
    green: "border-[#183126]/15 bg-[#183126]/10",
  };

  return (
    <div className="grid h-full min-h-[330px] grid-cols-[58px_1fr] bg-[#f3ecdd] sm:min-h-[520px] sm:grid-cols-[178px_1fr]">
      <aside className="flex flex-col bg-[#183126] p-3 text-[#f3ecdd] sm:p-5">
        <span className="text-sm font-semibold tracking-[-0.04em] sm:text-lg">
          sloth<span className="text-[#d86f3d]">.</span>
        </span>
        <div className="mt-10 hidden space-y-3 sm:block" aria-hidden="true">
          {["Pregled", "Termini", "Klijenti", "Tim"].map((item, index) => (
            <div
              key={item}
              className={`rounded-full px-3 py-2 text-xs ${
                index === 1
                  ? "bg-[#f3ecdd] text-[#183126]"
                  : "text-[#f3ecdd]/55"
              }`}
            >
              {item}
            </div>
          ))}
        </div>
        <div className="mt-auto hidden rounded-2xl border border-[#f3ecdd]/10 p-3 sm:block">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#f3ecdd]/45">
            Danas
          </p>
          <p className="mt-1 text-2xl font-medium">8</p>
          <p className="text-[11px] text-[#f3ecdd]/55">termina</p>
        </div>
      </aside>

      <div className="min-w-0 p-3 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#183126]/40">
              Raspored
            </p>
            <p className="mt-1 text-sm font-semibold text-[#183126] sm:text-xl">
              Tjedni pregled
            </p>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[#183126]/10 bg-white px-3 py-2 text-[11px] text-[#183126]/55 sm:flex">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            09:00 — 20:00
          </div>
        </div>

        <div className="mt-5 grid h-[248px] grid-cols-3 overflow-hidden rounded-2xl border border-[#183126]/10 bg-white sm:mt-7 sm:h-[390px] sm:grid-cols-5">
          {days.map((day, index) => (
            <div
              key={day}
              className={`relative border-[#183126]/10 ${index > 0 ? "border-l" : ""} ${index > 2 ? "hidden sm:block" : ""}`}
            >
              <div className="border-b border-[#183126]/10 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[#183126]/45 sm:text-xs">
                {day}
              </div>
              <div className="absolute inset-x-0 bottom-0 top-10 bg-[linear-gradient(to_bottom,transparent_24%,rgba(24,49,38,0.07)_25%,transparent_26%,transparent_49%,rgba(24,49,38,0.07)_50%,transparent_51%,transparent_74%,rgba(24,49,38,0.07)_75%,transparent_76%)]" />
              {appointments
                .filter((appointment) => appointment.day === index)
                .map((appointment) => (
                  <div
                    key={`${appointment.day}-${appointment.top}`}
                    className={`absolute left-1.5 right-1.5 rounded-lg border p-1.5 sm:left-2.5 sm:right-2.5 sm:rounded-xl sm:p-2.5 ${appointmentTone[appointment.tone]}`}
                    style={{ top: appointment.top, height: appointment.height }}
                  >
                    <span className="block h-1.5 w-2/3 rounded-full bg-[#183126]/20" />
                    <span className="mt-2 hidden h-1.5 w-1/2 rounded-full bg-[#183126]/10 sm:block" />
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TeamPlaceholder() {
  const people = [
    { initials: "MP", width: "72%", color: "#d86f3d" },
    { initials: "IK", width: "88%", color: "#9ab9ae" },
    { initials: "LA", width: "58%", color: "#315744" },
  ];

  return (
    <div className="h-full bg-[#f3ecdd] p-5 sm:p-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/40">
            Tim
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#183126]">
            Dan bez preklapanja.
          </p>
        </div>
        <span className="rounded-full bg-[#183126] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f3ecdd]">
          Uživo
        </span>
      </div>

      <div className="mt-9 space-y-4">
        {people.map((person, index) => (
          <div
            key={person.initials}
            className="rounded-2xl border border-[#183126]/10 bg-white p-4"
          >
            <div className="flex items-center gap-3">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white"
                style={{ backgroundColor: person.color }}
              >
                {person.initials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="h-2 w-20 rounded-full bg-[#183126]/20" />
                  <span className="text-[10px] text-[#183126]/35">
                    {index + 6} termina
                  </span>
                </div>
                <div className="bg-[#183126]/7 mt-3 h-2 overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full bg-[#d86f3d]"
                    style={{ width: person.width }}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BookingPlaceholder() {
  return (
    <div className="grid h-full place-items-center bg-[#9ab9ae] px-5 py-10 sm:px-8">
      <div className="w-full max-w-[300px] rounded-[2rem] border border-white/50 bg-[#f3ecdd] p-5 shadow-[0_28px_70px_rgba(24,49,38,0.2)]">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#183126]">
            Rezervacija
          </span>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-[#183126] text-[#f3ecdd]">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-7 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#183126]/40">
          Odaberite vrijeme
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["09:30", "11:00", "13:30", "15:00", "17:30", "19:00"].map(
            (time, index) => (
              <span
                key={time}
                className={`rounded-full border px-2 py-2 text-center text-[10px] font-medium ${
                  index === 4
                    ? "border-[#d86f3d] bg-[#d86f3d] text-white"
                    : "border-[#183126]/10 bg-white text-[#183126]/55"
                }`}
              >
                {time}
              </span>
            ),
          )}
        </div>
        <div className="mt-7 h-11 rounded-full bg-[#183126]" />
        <div className="mx-auto mt-4 h-1.5 w-20 rounded-full bg-[#183126]/10" />
      </div>
    </div>
  );
}

export function LandingContent() {
  const reduceMotion = useReducedMotion();

  return (
    <>
      <section
        id="mogucnosti"
        aria-labelledby="product-overview-title"
        className="relative overflow-hidden py-28 sm:py-36 lg:py-48"
      >
        <div
          className="pointer-events-none absolute -left-40 top-1/4 h-[32rem] w-[32rem] rounded-full bg-[#d86f3d]/10 blur-[110px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-40 top-0 h-[38rem] w-[38rem] rounded-full bg-[#9ab9ae]/25 blur-[130px]"
          aria-hidden="true"
        />

        <div className="container relative">
          <Reveal className="ml-auto max-w-5xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#183126]/10 bg-white/35 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-[#183126]/55 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d86f3d]" />
              Sve na jednom mjestu
            </span>
            <h2
              id="product-overview-title"
              className="mt-7 max-w-[12ch] text-balance text-[clamp(3.2rem,7vw,7.4rem)] font-semibold leading-[0.89] tracking-[-0.07em] text-[#183126]"
            >
              Softver koji djeluje
              <span className="block font-normal italic text-[#d86f3d]">
                jednako mirno kao što radi.
              </span>
            </h2>
            <p className="ml-auto mt-9 max-w-lg text-pretty text-lg leading-8 text-[#183126]/60 sm:text-xl">
              Rezervacije, raspored, tim i klijenti povezani su u jedan miran,
              jasan sustav.
            </p>
          </Reveal>

          <div className="relative mt-16 sm:mt-24 lg:-mx-10 lg:mt-32">
            <div
              className="bg-[#183126]/18 pointer-events-none absolute inset-x-[8%] bottom-[-6%] h-1/3 rounded-full blur-[70px]"
              aria-hidden="true"
            />
            <motion.div
              role="img"
              aria-label="Mjesto za snimku zaslona tjednog rasporeda u aplikaciji"
              className="border-[#183126]/12 relative overflow-hidden rounded-[1.75rem] border bg-[#183126] p-2 shadow-[0_50px_120px_rgba(24,49,38,0.2)] sm:rounded-[3rem] sm:p-3"
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 60, scale: 0.96, rotate: -2 }
              }
              whileInView={
                reduceMotion
                  ? undefined
                  : { opacity: 1, y: 0, scale: 1, rotate: -0.65 }
              }
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 1.1, ease }}
            >
              <div className="overflow-hidden rounded-[1.25rem] bg-[#f3ecdd] sm:rounded-[2.25rem]">
                <FrameChrome label="Snimka aplikacije / raspored" />
                <SchedulePlaceholder />
              </div>
            </motion.div>

            <motion.div
              className="absolute -right-3 -top-5 hidden items-center gap-3 rounded-full border border-white/60 bg-white/75 px-4 py-3 text-xs font-medium text-[#183126] shadow-[0_20px_50px_rgba(24,49,38,0.15)] backdrop-blur-xl sm:flex lg:right-2 lg:top-[14%]"
              initial={reduceMotion ? false : { opacity: 0, x: 24 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.75, delay: 0.65, ease }}
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d86f3d] text-white">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              Novi termin je potvrđen
            </motion.div>

            <motion.div
              className="absolute -bottom-5 left-[7%] hidden rounded-full border border-[#183126]/10 bg-[#f3ecdd]/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#183126]/60 shadow-lg backdrop-blur-xl md:block"
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.75, delay: 0.78, ease }}
            >
              Jedan pogled. Cijeli dan.
            </motion.div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="feature-chapter-title"
        className="relative mx-2 overflow-hidden rounded-[2.5rem] bg-[#183126] py-24 text-[#f3ecdd] sm:mx-4 sm:rounded-[4.5rem] sm:py-32 lg:py-40"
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

        <div className="container relative">
          <div className="grid items-end gap-10 lg:grid-cols-[1fr_0.65fr] lg:gap-16">
            <Reveal>
              <span className="inline-flex rounded-full border border-[#f3ecdd]/15 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-[#f3ecdd]/55">
                U jednom ritmu
              </span>
              <h2
                id="feature-chapter-title"
                className="mt-7 max-w-[11ch] text-balance text-[clamp(3.2rem,6.4vw,6.8rem)] font-semibold leading-[0.9] tracking-[-0.065em]"
              >
                Posao teče.
                <span className="block font-normal italic text-[#d86f3d]">
                  Sloth drži konce.
                </span>
              </h2>
            </Reveal>
            <Reveal delay={0.12} className="lg:pb-3">
              <p className="max-w-md text-lg leading-8 text-[#f3ecdd]/60">
                Klijenti biraju termin sami. Tim ostaje usklađen. Vi uvijek
                znate što slijedi.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                {["Online booking", "Raspored tima", "Baza klijenata"].map(
                  (feature) => (
                    <span
                      key={feature}
                      className="rounded-full border border-[#f3ecdd]/15 bg-[#f3ecdd]/5 px-3.5 py-2 text-xs text-[#f3ecdd]/65 backdrop-blur-sm"
                    >
                      {feature}
                    </span>
                  ),
                )}
              </div>
            </Reveal>
          </div>

          <div className="relative mt-20 pb-20 sm:mt-28 sm:pb-28 lg:-mx-8 lg:min-h-[720px] lg:pb-0">
            <motion.div
              role="img"
              aria-label="Mjesto za snimku zaslona upravljanja timom"
              className="relative z-10 w-[94%] overflow-hidden rounded-[2rem] border border-[#f3ecdd]/15 bg-[#f3ecdd] shadow-[0_55px_130px_rgba(8,22,16,0.42)] sm:w-[82%] sm:rounded-[3rem] lg:w-[76%]"
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 52, rotate: -3, scale: 0.96 }
              }
              whileInView={
                reduceMotion
                  ? undefined
                  : { opacity: 1, y: 0, rotate: -1.4, scale: 1 }
              }
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 1, ease }}
            >
              <FrameChrome label="Snimka aplikacije / tim" />
              <TeamPlaceholder />
            </motion.div>

            <motion.div
              role="img"
              aria-label="Mjesto za snimku zaslona booking widgeta"
              className="relative z-20 -mt-12 ml-auto w-[74%] overflow-hidden rounded-[2rem] border border-[#f3ecdd]/20 bg-[#f3ecdd] shadow-[0_55px_120px_rgba(8,22,16,0.48)] sm:-mt-32 sm:w-[46%] sm:rounded-[3rem] lg:absolute lg:bottom-0 lg:right-0 lg:mt-0 lg:w-[38%]"
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 64, rotate: 5, scale: 0.94 }
              }
              whileInView={
                reduceMotion
                  ? undefined
                  : { opacity: 1, y: 0, rotate: 2.2, scale: 1 }
              }
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 1, delay: 0.18, ease }}
            >
              <FrameChrome label="Snimka aplikacije / widget" />
              <BookingPlaceholder />
            </motion.div>

            <motion.div
              className="absolute bottom-[7%] left-[6%] z-30 hidden items-center gap-3 rounded-full border border-[#f3ecdd]/15 bg-[#183126]/75 px-4 py-3 text-xs text-[#f3ecdd]/70 shadow-xl backdrop-blur-xl sm:flex lg:bottom-auto lg:left-[52%] lg:top-[17%]"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.7, ease }}
            >
              <UsersRound
                className="h-4 w-4 text-[#d86f3d]"
                aria-hidden="true"
              />
              Tim je usklađen
            </motion.div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="workflow-title"
        className="relative overflow-hidden py-28 sm:py-36 lg:py-48"
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9ab9ae]/20 blur-[110px]"
          aria-hidden="true"
        />

        <div className="container relative">
          <Reveal className="mx-auto max-w-5xl text-center">
            <span className="inline-flex rounded-full border border-[#183126]/10 bg-white/30 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-[#183126]/50 backdrop-blur-sm">
              Bez trenja
            </span>
            <h2
              id="workflow-title"
              className="mx-auto mt-7 max-w-[13ch] text-balance text-[clamp(3.2rem,6vw,6.5rem)] font-semibold leading-[0.91] tracking-[-0.065em] text-[#183126]"
            >
              Od klika do termina.
              <span className="block font-normal italic text-[#d86f3d]">
                Bez suvišne poruke.
              </span>
            </h2>
          </Reveal>

          <div className="relative mx-auto mt-20 max-w-6xl sm:mt-28 lg:min-h-[420px]">
            <svg
              viewBox="0 0 1100 320"
              fill="none"
              className="pointer-events-none absolute inset-x-0 top-4 hidden h-[320px] w-full lg:block"
              aria-hidden="true"
            >
              <path
                d="M70 170C210 40 360 38 510 172C665 310 820 294 1030 116"
                stroke="rgba(24,49,38,0.16)"
                strokeWidth="2"
                strokeDasharray="7 10"
              />
            </svg>

            <div className="grid gap-14 lg:grid-cols-3 lg:gap-20">
              {[
                {
                  icon: MousePointer2,
                  title: "Klijent bira",
                  description: "Uslugu, djelatnika i vrijeme.",
                  position: "lg:translate-y-20",
                },
                {
                  icon: WandSparkles,
                  title: "Sloth usklađuje",
                  description: "Dostupnost se provjerava odmah.",
                  position: "lg:translate-y-0",
                },
                {
                  icon: CalendarCheck2,
                  title: "Termin je spreman",
                  description: "Tim ga vidi u svom rasporedu.",
                  position: "lg:translate-y-28",
                },
              ].map(({ icon: Icon, title, description, position }, index) => (
                <Reveal
                  key={title}
                  delay={index * 0.1}
                  className={`relative flex gap-5 lg:block ${position}`}
                >
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] border border-[#183126]/10 bg-[#f3ecdd]/75 text-[#183126] shadow-[0_18px_50px_rgba(24,49,38,0.1)] backdrop-blur-xl lg:h-20 lg:w-20 lg:rounded-[1.75rem]">
                    <Icon
                      className="h-6 w-6 lg:h-7 lg:w-7"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="pt-1 lg:pt-0">
                    <h3 className="text-2xl font-semibold tracking-[-0.04em] text-[#183126] lg:mt-7">
                      {title}
                    </h3>
                    <p className="mt-2 max-w-[16rem] leading-7 text-[#183126]/55">
                      {description}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative mx-2 mb-2 overflow-hidden rounded-[2.5rem] bg-[#d86f3d] text-white sm:mx-4 sm:rounded-[4.5rem]">
        <div
          className="pointer-events-none absolute -right-24 top-1/2 h-[32rem] w-[32rem] -translate-y-1/2 rounded-full border border-white/15"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-5 top-1/2 h-[20rem] w-[20rem] -translate-y-1/2 rounded-full border border-white/15"
          aria-hidden="true"
        />

        <div className="container relative py-20 sm:py-28 lg:py-36">
          <Reveal className="grid items-end gap-12 lg:grid-cols-[1fr_auto]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-white/70 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Vaš raspored može mirnije
              </span>
              <h2 className="mt-7 max-w-[10ch] text-balance text-[clamp(3.2rem,6.4vw,7rem)] font-semibold leading-[0.89] tracking-[-0.07em]">
                Pogledajte Sloth u pokretu.
              </h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:pb-3">
              <Link
                href="/demo"
                className="group inline-flex items-center justify-center gap-3 whitespace-nowrap rounded-full bg-[#183126] px-6 py-3.5 font-medium text-white transition-transform hover:-translate-y-0.5"
              >
                Zatraži demo
                <ArrowUpRight
                  className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/cijene"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-white/30 bg-white/10 px-6 py-3.5 font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                Pogledaj planove
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="border-[#183126]/12 container flex flex-col gap-5 border-t py-8 text-sm text-[#183126]/50 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold tracking-[-0.03em] text-[#183126]">
          sloth<span className="text-[#d86f3d]">.</span>
        </p>
        <p>Rezervacije bez žurbe.</p>
        <div className="flex gap-5">
          <Link
            href="/cijene"
            className="transition-colors hover:text-[#183126]"
          >
            Planovi
          </Link>
          <Link
            href="/prijava"
            className="transition-colors hover:text-[#183126]"
          >
            Prijava
          </Link>
        </div>
      </footer>
    </>
  );
}
