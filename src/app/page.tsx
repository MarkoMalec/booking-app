import { CalendarDays, ShieldCheck, Users } from "lucide-react";
import { SlothHero } from "~/components/landing/sloth-hero";
import { DEFAULT_BUSINESS_SLUG } from "~/lib/business/context";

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
    <main className="min-h-screen bg-[#f3ecdd]">
      <SlothHero bookingHref={`/book/${DEFAULT_BUSINESS_SLUG}`} />
      <section className="mx-auto grid max-w-7xl gap-4 px-6 py-20 sm:px-10 md:grid-cols-3 lg:px-12 lg:py-28">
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
  );
}
