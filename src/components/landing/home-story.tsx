import Link from "next/link";
import { ArrowUpRight, Check, Plus, Mail } from "lucide-react";
import { PLANS } from "~/lib/billing/plans";
import { CalmSchedule } from "./calm-schedule";
import { BookingPlayground } from "./booking-playground";
import { StoryClosing } from "./story-closing";
import styles from "./home-story.module.css";

const operations = [
  { title: "Ljudi, usluge i smjene.", text: "Povežite usluge s djelatnicima koji ih rade. Postavite trajanje, radno vrijeme i pauze, pa ponudite klijentima termine koji se uklapaju u vaš raspored.", details: ["Raspored tima", "Trajanje usluga", "Radno vrijeme"] },
  { title: "Klijent ima svoje mjesto.", text: "Kontakti i povijest rezervacija ostaju na jednom mjestu. Kad se klijent vrati, imate pregled njegovih prethodnih dolazaka bez traženja po porukama.", details: ["Baza klijenata", "Povijest dolazaka", "Kontakt podaci"] },
  { title: "Promjena plana? Sve je tu.", text: "Upravljajte promjenama termina, šaljite e-mail obavijesti i vodite listu čekanja. Kad se mjesto oslobodi, lakše ga je ponuditi klijentu koji čeka.", details: ["E-mail obavijesti", "Lista čekanja", "Izmjene termina"] },
  { title: "Jedno mjesto. Ili nekoliko.", text: "Svaka lokacija ima svoj tim, usluge i raspored. Sloth ih drži povezanima, tako da poslovanje možete pratiti iz istog sustava.", details: ["Više lokacija", "Odvojeni rasporedi", "Povezan pregled"] },
];

const faqs = [
  { question: "Mogu li prvo isprobati Sloth?", answer: `Da. Besplatan demo račun omogućuje upoznavanje rasporeda i postavki za do ${PLANS.demo.limits.locations} lokacije, ${PLANS.demo.limits.workers} djelatnika, ${PLANS.demo.limits.services} usluga i ${PLANS.demo.limits.appointments} termina. U demo planu nisu uključene javne rezervacije, e-mail obavijesti ni lista čekanja.` },
  { question: "Trebam li vlastitu web-stranicu?", answer: "Ne. Klijenti mogu rezervirati preko vaše javne Sloth stranice. Ako već imate svoju web-stranicu, obrazac za rezervacije možete ugraditi u nju." },
  { question: "Kako Sloth zna koji su termini slobodni?", answer: "Dostupnost se određuje prema odabranoj usluzi, njezinu trajanju, djelatnicima i njihovom radnom vremenu te postojećim rezervacijama. Klijent bira među ponuđenim slobodnim terminima." },
  { question: "Što trebam pripremiti za početak?", answer: "Osnovne podatke o poslovanju, popis usluga s trajanjem, djelatnike i njihovo radno vrijeme. Nakon postavljanja možete provjeriti raspored i pripremiti svoju stranicu za rezervacije." },
];

export function HomeStory() {
  return (
    <div className={styles.story}>
      <CalmSchedule />
      <BookingPlayground />
      <section className={styles.operations} aria-labelledby="operations-title">
        <div className={styles.inner}>
          <div className={styles.operationsIntro}>
            <div><p className={styles.eyebrow}>03 / Iza jednog mirnog dana</p><h2 id="operations-title" className={styles.heading}>Vaš posao ima<br /><span className={styles.accent}>svoj ritam.</span></h2><p className={styles.body}>Jedna stolica ili nekoliko lokacija. Sloth povezuje male detalje zbog kojih cijeli posao teče lakše.</p></div>
            <div className={styles.operationsList}>
              {operations.map((operation, index) => <details key={operation.title} className={styles.operation} open={index === 0}><summary><span>0{index + 1}</span><h3>{operation.title}</h3><Plus aria-hidden="true" /></summary><div className={styles.operationContent}><p>{operation.text}</p><ul>{operation.details.map((detail) => <li key={detail}><Check aria-hidden="true" />{detail}</li>)}</ul></div></details>)}
            </div>
          </div>
          <div className={styles.businessBand}><p>Za ljude koji rade<br />s ljudima.</p><div className={styles.businessNames}>{["Saloni", "Barberi", "Spa i wellness", "Ordinacije", "Studiji", "Radionice"].map((business) => <span key={business}>{business}</span>)}</div></div>
        </div>
      </section>
      <section id="planovi" className={styles.pricing} aria-labelledby="pricing-title">
        <div className={styles.inner}>
          <div className={styles.pricingIntro}><div><p className={styles.eyebrow}>04 / Prostor za vaš sljedeći korak</p><h2 id="pricing-title" className={styles.heading}>Malo danas.<br /><span className={styles.accent}>Više kad zatreba.</span></h2></div><p>Od malog tima do više lokacija. Odaberite prostor koji vašem poslu treba.</p></div>
          <div className={styles.plans}>
            {([PLANS.starter, PLANS.standard, PLANS.pro]).map((plan, index) => <article key={plan.key} className={styles.plan}>
              <div className={styles.planName}><span>0{index + 1}</span><h3>{plan.name}</h3></div>
              <p className={styles.planPrice}><strong>{plan.pricePerMonth} €</strong><span>/ mjesečno</span></p>
              <p className={styles.planDescription}>{plan.description}</p>
              <ul><li><Check aria-hidden="true" />{plan.limits.locations === null ? "Neograničeno lokacija" : plan.limits.locations === 1 ? "1 lokacija" : `Do ${plan.limits.locations} lokacije`}</li><li><Check aria-hidden="true" />{plan.limits.workers === null ? "Neograničeno djelatnika" : `Do ${plan.limits.workers} djelatnika`}</li><li><Check aria-hidden="true" />Neograničeno usluga i termina</li></ul>
              <Link href="/registracija" className={`${styles.button} ${index === 1 ? "" : styles.buttonOutline}`} aria-label={`Isprobajte Sloth prije odabira plana ${plan.name}`}>Započnite s demo računom<ArrowUpRight aria-hidden="true" /></Link>
            </article>)}
          </div>
          <p className={styles.planShared}><Mail aria-hidden="true" />Svi plaćeni planovi uključuju online rezervacije, e-mail obavijesti i listu čekanja.</p>
          <div className={styles.demoPlan}><div><h3>Prvo se upoznajte. Besplatno.</h3><p>Demo račun: {PLANS.demo.limits.locations} lokacije, {PLANS.demo.limits.workers} djelatnika i {PLANS.demo.limits.appointments} termina za istraživanje sustava. Javne rezervacije, e-mail obavijesti i lista čekanja dostupni su u plaćenim planovima.</p></div><Link href="/registracija" className={styles.textLink}>Otvorite demo račun<ArrowUpRight aria-hidden="true" /></Link></div>
        </div>
      </section>
      <section className={styles.faq} aria-labelledby="faq-title">
        <div className={`${styles.inner} ${styles.faqGrid}`}><div><p className={styles.eyebrow}>Još nekoliko sitnica</p><h2 id="faq-title" className={styles.heading}>Da sve bude<br /><span className={styles.accent}>na svom mjestu.</span></h2></div><div>{faqs.map((faq) => <details key={faq.question} className={styles.operation}><summary><h3>{faq.question}</h3><Plus aria-hidden="true" /></summary><div className={styles.operationContent}><p>{faq.answer}</p></div></details>)}</div></div>
      </section>
      <StoryClosing />
    </div>
  );
}
