"use client";

import { useRef } from "react";
import { ArrowDownRight, Check, CheckCheck } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./home-story.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const appointments = [
  { day: "PON", time: "09:00 — 10:00", service: "Manikura", request: "Imate slobodno u ponedjeljak?", channel: "Nova poruka", tone: "peach", x: 95, y: 45, rotate: -9 },
  { day: "UTO", time: "10:00 — 10:45", service: "Šišanje i oblikovanje", request: "Može u utorak u deset?", channel: "Upit za termin", tone: "sage", x: -20, y: -70, rotate: 7 },
  { day: "SRI", time: "09:00 — 10:00", service: "Opuštajuća masaža", request: "Za mene jedan sat mira.", channel: "Online rezervacija", tone: "paper", x: -75, y: 80, rotate: -7 },
  { day: "PON", time: "11:00 — 12:00", service: "Njega lica", request: "Kad mogu doći na tretman?", channel: "Nova poruka", tone: "paper", x: 200, y: -5, rotate: 5 },
  { day: "UTO", time: "12:30 — 13:00", service: "Vrijeme za predah", request: "I malo vremena za sebe.", channel: "Vaša pauza", tone: "peach", x: 35, y: -10, rotate: -5 },
  { day: "SRI", time: "11:00 — 11:45", service: "Šišanje i brada", request: "Šišanje i brada, može?", channel: "Upit za termin", tone: "sage", x: -100, y: -10, rotate: 8 },
];

export function CalmSchedule() {
  const root = useRef<HTMLElement>(null);

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add({
      desktop: "(min-width: 1024px) and (min-height: 740px)",
      mobile: "(max-width: 699px)",
      motion: "(prefers-reduced-motion: no-preference)",
    }, (context) => {
      if (!context.conditions?.motion || !root.current) return;
      const desktop = context.conditions.desktop;
      const mobile = context.conditions.mobile;
      const select = gsap.utils.selector(root.current);
      const cards = select("[data-appointment]") as HTMLElement[];
      const stage = root.current.querySelector<HTMLElement>("[data-schedule-stage]");
      const board = root.current.querySelector<HTMLElement>("[data-calendar]");
      if (!stage || !board) return;

      // Initial and final geometry belong to the same elements. GSAP only
      // animates composited transforms/opacity, with no scroll-time React work.
      cards.forEach((card, index) => {
        const appointment = appointments[index];
        if (!appointment) return;
        gsap.set(card, {
          x: mobile ? (index % 2 ? -12 : 8) : appointment.x,
          y: mobile ? 5 : appointment.y,
          rotation: mobile ? appointment.rotate * 0.35 : appointment.rotate,
        });
      });
      gsap.set(select("[data-request]"), { autoAlpha: 1 });
      gsap.set(select("[data-calendar-surface]"), { opacity: mobile ? 0.45 : 0.18 });
      gsap.set(select("[data-scene-confirmation]"), { opacity: 0 });
      gsap.set(select("[data-scene-progress]"), { scaleX: 0 });

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: desktop ? stage : board,
          start: desktop ? "top 76px" : "top 80%",
          end: desktop ? () => `+=${Math.round(window.innerHeight * 1.15)}` : "bottom 70%",
          pin: desktop ? stage : false,
          scrub: mobile ? 0.3 : 0.55,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onToggle: ({ isActive }) => {
            cards.forEach((card) => { card.style.willChange = isActive ? "transform" : "auto"; });
          },
        },
      });
      timeline
        .to(select("[data-scene-progress]"), { scaleX: 1, duration: 1.15 }, 0)
        .to(select("[data-calendar-surface]"), { opacity: 1, duration: 0.38 }, 0.12)
        .to(cards, { x: 0, y: 0, rotation: 0, duration: 0.59, stagger: 0.045, ease: "power2.inOut" }, 0.12)
        .to(select("[data-request]"), { autoAlpha: 0, duration: 0.18, stagger: 0.035 }, 0.43)
        .to(select("[data-scene-confirmation]"), { opacity: 1, duration: 0.18 }, 0.91);

      return () => { cards.forEach((card) => { card.style.willChange = "auto"; }); };
    });
    return () => media.revert();
  }, { scope: root });

  return (
    <section ref={root} id="mogucnosti" className={styles.schedule} aria-labelledby="schedule-title">
      <div className={styles.scheduleStage} data-schedule-stage>
        <div className={styles.sceneTop}>
          <p className={styles.eyebrow}>01 / Manje dogovaranja. Više mira.</p>
          <span>VAŠ DAN, U SVOM RITMU</span>
        </div>
        <div className={styles.sceneHeading}>
          <h2 id="schedule-title">Dan sjedne<em>na svoje mjesto.</em></h2>
          <p className={styles.sceneDescription}>
            Poruke, pozivi, papirići. Sloth ih mijenja online rezervacijama i jednim preglednim rasporedom. Za vas, vaš tim i malo više mira.
          </p>
        </div>
        <div
          className={styles.calendar}
          data-calendar
          role="img"
          aria-label="Ilustracija: upiti za termine postaju organiziran raspored od ponedjeljka do srijede. Svaka usluga dobiva svoje vrijeme, a u rasporedu ostaje i pauza."
        >
          <div className={styles.calendarSurface} data-calendar-surface aria-hidden="true">
            <div className={styles.calendarTop}><strong>Jedan pogled. Cijeli dan.</strong><span>Primjer rasporeda · sloth.</span></div>
            <div className={styles.calendarGrid}>
              {["Ponedjeljak", "Utorak", "Srijeda"].map((day, i) => <div className={styles.calendarDay} key={day}><b>{day}</b> / 0{i + 7}</div>)}
            </div>
          </div>
          {appointments.map((appointment) => (
            <div key={appointment.service} className={styles.appointment} data-appointment data-tone={appointment.tone} data-day={appointment.day} aria-hidden="true">
              <div className={styles.appointmentTime}><span>{appointment.time}</span><Check /></div>
              <strong className={styles.appointmentName}>{appointment.service}</strong>
              <div className={styles.request} data-request><span>{appointment.channel}</span><q>{appointment.request}</q></div>
            </div>
          ))}
        </div>
        <div className={styles.sceneBottom}>
          <div className={styles.sceneProgress} aria-hidden="true"><span>Poruke na sve strane</span><span className={styles.progressTrack}><i data-scene-progress /></span><span>Sve na svom mjestu</span></div>
          <p className={styles.sceneConfirmation} data-scene-confirmation><CheckCheck aria-hidden="true" />Termini, tim i predah. Sve stane u dan.</p>
        </div>
        <div className={styles.sceneSkip}><a className={styles.textLink} href="#isprobaj">Isprobajte kako radi<ArrowDownRight aria-hidden="true" /></a></div>
      </div>
    </section>
  );
}
