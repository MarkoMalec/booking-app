import Link from "next/link";
import { CalendarDays, ShieldCheck, Users } from "lucide-react";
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
    <main className="min-h-screen bg-gradient-to-b from-orange-50 to-white">
      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center sm:py-32">
        <p className="rounded-full border bg-white px-4 py-1 text-sm text-muted-foreground">
          Booking platforma za uslužne djelatnosti
        </p>
        <h1 className="mt-8 max-w-3xl text-5xl font-semibold tracking-tight sm:text-6xl">
          Rezervacije i poslovni raspored na jednom mjestu.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Klijenti rezerviraju online, a vaš tim upravlja rasporedom, uslugama i
          klijentima iz jednog dashboarda.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link
            href={`/book/${DEFAULT_BUSINESS_SLUG}`}
            className="rounded-md bg-primary px-5 py-3 font-medium text-primary-foreground"
          >
            Otvori rezervacije
          </Link>
          <Link
            href="/prijava"
            className="rounded-md border bg-white px-5 py-3 font-medium"
          >
            Prijava za djelatnike
          </Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-24 md:grid-cols-3">
        {features.map(({ icon: Icon, title, description }) => (
          <article
            key={title}
            className="rounded-xl border bg-white p-6 shadow-sm"
          >
            <Icon className="h-6 w-6 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">{title}</h2>
            <p className="mt-2 text-muted-foreground">{description}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
