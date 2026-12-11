"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./home-story.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function StoryClosing() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from("[data-closing-underline]", { scaleX: 0, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: root.current, start: "top 72%", once: true } });
    });
    return () => media.revert();
  }, { scope: root });

  return (
    <footer ref={root} className={styles.closing}>
      <div className={styles.inner}>
        <p className={styles.eyebrow}>Dobar dan počinje dobrim rasporedom.</p>
        <div className={styles.closingTop}>
          <h2>Vi radite svoje.<br />Sloth čuva <em>vrijeme.<i data-closing-underline aria-hidden="true" /></em></h2>
          <div className={styles.closingAction}><Link href="/registracija" className={styles.button}>Upoznajte svoj mirniji dan<ArrowUpRight aria-hidden="true" /></Link><p>Počnite besplatnim demo računom.</p></div>
        </div>
        <div className={styles.footerNav}>
          <p>Online rezervacije i mirniji raspored.<br />Za ljude koji rade s ljudima.</p>
          <nav aria-label="Podnožje"><a href="#mogucnosti">Mogućnosti</a><a href="#isprobaj">Isprobajte</a><a href="#planovi">Planovi</a><Link href="/prijava">Prijava</Link></nav>
        </div>
        <div className={styles.wordmark} aria-hidden="true">sloth<span>.</span></div>
        <div className={styles.footerBottom}><p>© {new Date().getFullYear()} Sloth. Sva prava pridržana.</p><p>Manje poruka. Više vremena. Bez žurbe.</p></div>
      </div>
    </footer>
  );
}
