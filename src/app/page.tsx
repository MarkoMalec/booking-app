import { CalendarDays, ShieldCheck, Users } from "lucide-react";
import { Header } from "~/components/landing/header";
import { SlothHero } from "~/components/landing/sloth-hero";

const features = [
  {
    icon: CalendarDays,
    title: "Online rezervacije",
    description: "Jednostavan tijek rezervacije povezan s rasporedom tima.",
  },
  {
    icon: Users,
    title: "Klijenti i djelatnici",
    description: "Jedno mjesto za usluge, klijente, smjene i termine.",
  },
  {
    icon: ShieldCheck,
    title: "Sigurno upravljanje",
    description: "Odvojeni javni booking i zaštićeni poslovni dashboard.",
  },
];

export default function ProductLandingPage() {
  return (
    <>
      <Header />
      <main className="landing-page min-h-screen">
        <SlothHero />
        <section
          id="mogucnosti"
          className="container grid scroll-mt-24 gap-4 py-20 md:grid-cols-3 lg:py-28"
        >
          {features.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-[1.5rem] border border-[#183126]/10 bg-white/55 p-7 shadow-sm backdrop-blur-sm"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-[#183126] text-white">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#183126]">
                {title}
              </h2>
              <p className="mt-2 leading-7 text-[#183126]/60">{description}</p>
            </article>
          ))}
        </section>
      </main>
    </>
  );
}
