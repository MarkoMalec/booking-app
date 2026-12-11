"use client";

import { useRef, useState } from "react";
import { ArrowRight, Check, Flower2, Scissors, Sparkles, Clock3 } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import styles from "./home-story.module.css";

const businesses = [
  { label: "Beauty salon", title: "Vrijeme za njegu.", note: "Od manikure do njege lica. Svaka usluga ima svoje trajanje i svoje mjesto.", icon: Sparkles, services: [{ name: "Manikura", duration: 60, times: ["09:00", "10:30", "12:00", "14:00", "15:30", "17:00"] }, { name: "Njega lica", duration: 45, times: ["09:15", "11:00", "13:15", "14:30", "16:00", "17:15"] }, { name: "Oblikovanje obrva", duration: 30, times: ["09:00", "09:30", "11:30", "13:00", "15:00", "17:30"] }] },
  { label: "Barber", title: "Dobar rez. Dobar dan.", note: "Šišanje, brijanje i vrijeme između. Raspored koji prati ritam vaše stolice.", icon: Scissors, services: [{ name: "Muško šišanje", duration: 30, times: ["09:00", "09:30", "11:30", "13:00", "15:00", "17:30"] }, { name: "Šišanje i brada", duration: 45, times: ["09:15", "11:00", "13:15", "14:30", "16:00", "17:15"] }, { name: "Uređivanje brade", duration: 30, times: ["09:00", "09:30", "11:30", "13:00", "15:00", "17:30"] }] },
  { label: "Wellness", title: "Mir počinje terminom.", note: "Masaže i tretmani, s dovoljno prostora za svakog gosta. I za vas.", icon: Flower2, services: [{ name: "Opuštajuća masaža", duration: 60, times: ["09:00", "10:30", "12:00", "14:00", "15:30", "17:00"] }, { name: "Masaža leđa", duration: 30, times: ["09:00", "09:30", "11:30", "13:00", "15:00", "17:30"] }, { name: "Aromaterapija", duration: 45, times: ["09:15", "11:00", "13:15", "14:30", "16:00", "17:15"] }] },
];

export function BookingPlayground() {
  const [businessIndex, setBusinessIndex] = useState(0);
  const [serviceIndex, setServiceIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [time, setTime] = useState("09:00");
  const panel = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);
  const business = businesses[businessIndex]!;
  const service = business.services[serviceIndex]!;
  const Icon = business.icon;

  useGSAP(() => {
    if (shouldFocus.current) {
      focusTarget.current?.focus({ preventScroll: true });
      shouldFocus.current = false;
    }
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (!panel.current) return;
      gsap.fromTo(panel.current.querySelector("[data-demo-content]"), { opacity: 0.4, y: 7 }, { opacity: 1, y: 0, duration: 0.32, ease: "power2.out" });
      if (step === 2) gsap.fromTo(panel.current.querySelector("[data-receipt-check]"), { scale: 0.8 }, { scale: 1, duration: 0.45, ease: "power3.out" });
    });
    return () => media.revert();
  }, { scope: panel, dependencies: [step, businessIndex], revertOnUpdate: true });

  function nextStep(next: number) {
    shouldFocus.current = true;
    setStep(next);
  }

  return (
    <section id="isprobaj" className={styles.booking} aria-labelledby="booking-title">
      <div className={styles.inner}>
        <div className={styles.sectionIntro}>
          <div><p className={styles.eyebrow}>02 / S druge strane rasporeda</p><h2 id="booking-title" className={styles.heading}>Njihov termin.<br /><span className={styles.accent}>Tri mala koraka.</span></h2></div>
          <p className={styles.body}>Dok ste vi uz klijenta, sljedeći već bira svoj termin. Usluga, slobodno vrijeme, potvrda. Isprobajte sami.</p>
        </div>
        <div className={styles.bookingBoard}>
          <div className={styles.bookingNarrative}>
            <div className={styles.businessSwitch} role="group" aria-label="Odaberite primjer poslovanja">
              {businesses.map((item, index) => <button type="button" key={item.label} aria-pressed={index === businessIndex} onClick={() => { setBusinessIndex(index); setServiceIndex(0); setTime(businesses[index]!.services[0]!.times[0]!); setStep(0); }}>{item.label}</button>)}
            </div>
            <div className={styles.bookingBusiness}><Icon className={styles.businessIcon} aria-hidden="true" /><h3>{business.title}</h3><p>{business.note}</p></div>
            <ol className={styles.steps} aria-label="Koraci rezervacije">
              {["Odabir usluge", "Slobodan termin", "Potvrda rezervacije"].map((label, index) => <li key={label} data-current={step >= index} aria-current={step === index ? "step" : undefined}><span>{step > index ? <Check aria-hidden="true" /> : `0${index + 1}`}</span>{label}</li>)}
            </ol>
          </div>
          <div ref={panel} className={styles.bookingPanel}>
            <div className={styles.demoLabel}><b>sloth<span>.</span></b><span>Interaktivni primjer / 0{step + 1}</span></div>
            <div data-demo-content>
              {step === 0 && <>
                <h4 ref={focusTarget} tabIndex={-1}>Što ćemo rezervirati?</h4>
                <p className={styles.demoHint}>Odaberite uslugu i pronađite svoj trenutak.</p>
                <fieldset className={styles.serviceList}><legend>Usluga</legend>
                  {business.services.map((item, index) => <label className={styles.serviceOption} key={item.name}><input type="radio" name="demo-service" value={item.name} checked={index === serviceIndex} onChange={() => { setServiceIndex(index); setTime(item.times[0]!); }} /><span><strong>{item.name}</strong><small>{item.duration} min · {business.label}</small></span><i className={styles.radioMark} aria-hidden="true" /></label>)}
                </fieldset>
              </>}
              {step === 1 && <>
                <h4 ref={focusTarget} tabIndex={-1}>Kada vam odgovara?</h4>
                <p className={styles.demoHint}>{service.name} · {service.duration} min</p>
                <div className={styles.dateStrip}><strong>07</strong><span><b>Ponedjeljak</b>Rujan · primjer dostupnosti</span></div>
                <fieldset className={styles.timeOptions}><legend>Slobodno vrijeme</legend>{service.times.map((slot) => <label key={slot} className={styles.timeOption}><input type="radio" name="demo-time" value={slot} checked={slot === time} onChange={() => setTime(slot)} />{slot}</label>)}</fieldset>
                <p className={styles.availabilityNote}><Clock3 aria-hidden="true" />Ponuđeni termini prate trajanje odabrane usluge.</p>
              </>}
              {step === 2 && <div className={styles.receipt}>
                <div className={styles.receiptCheck} data-receipt-check><Check aria-hidden="true" /></div>
                <h4 ref={focusTarget} tabIndex={-1}>I to je to.</h4>
                <p className={styles.demoHint}>Ovako izgleda potvrđen termin.</p>
                <dl><div><dt>Usluga</dt><dd>{service.name}</dd></div><div><dt>Vrijeme</dt><dd>Pon, 07. rujna · {time}</dd></div><div><dt>Trajanje</dt><dd>{service.duration} min</dd></div></dl>
                <p className={styles.availabilityNote} style={{ marginTop: 17 }}><Check aria-hidden="true" />Klijentu potvrda. Vašem timu jasan raspored.</p>
              </div>}
            </div>
            <div className={styles.demoActions}>
              {step === 1 && <button type="button" className={styles.backButton} onClick={() => nextStep(0)}>Natrag</button>}
              {step < 2 ? <button type="button" className={styles.button} onClick={() => nextStep(step + 1)}>{step === 0 ? "Pronađi termin" : "Potvrdi primjer termina"}<ArrowRight aria-hidden="true" /></button> : <button type="button" className={`${styles.button} ${styles.buttonOutline}`} onClick={() => nextStep(0)}>Isprobaj ponovno<ArrowRight aria-hidden="true" /></button>}
            </div>
            <span className="sr-only" role="status" aria-live="polite">{step === 2 ? `Primjer potvrđen: ${service.name}, ponedjeljak u ${time}. Nije kreirana stvarna rezervacija.` : ""}</span>
            <noscript><p className={styles.demoHint}>Za interaktivni primjer uključite JavaScript. Klijent odabire uslugu, slobodan termin i potvrđuje rezervaciju.</p></noscript>
          </div>
        </div>
        <p className={styles.demoFootnote}><span>Ovo je ilustracija rezervacije. Nema slanja podataka ni stvarnog naručivanja.</span><span>Vaše usluge. Vaše trajanje. Vaša dostupnost.</span></p>
      </div>
    </section>
  );
}
