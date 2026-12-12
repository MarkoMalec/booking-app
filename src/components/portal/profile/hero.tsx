import Link from "next/link";
import {
  BellRing,
  CalendarClock,
  ChevronRight,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Users,
  Wallet,
  Zap,
  ListChecks,
} from "lucide-react";
import { BusinessTypeIcon } from "../business-type";
import { ListingCover } from "../listing-cover";
import { OpenStatus } from "../open-status";
import { BookButton } from "./booking-context";
import { ShareButton } from "./share-button";
import type { PortalProfile } from "~/lib/portal/profile";
import {
  PORTAL_TYPE_META,
  formatPortalPrice,
  pluralHr,
} from "~/lib/portal/types";

const iconButton =
  "grid h-12 w-12 place-items-center rounded-full bg-white text-sloth-ink ring-1 ring-sloth-ink/10 transition-colors hover:bg-sloth-ink hover:text-sloth-cream focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay";

export function mapsHref(mapQuery: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
}

export function ProfileHero({ profile }: { profile: PortalProfile }) {
  const { catalog, type, logoUrl, contact, mapQuery, hours, closures } = profile;
  const { business } = catalog;
  const multi = business.locations.length > 1;
  const address = mapQuery ?? business.location.address;
  const city = profile.locality;
  const phoneHref = contact?.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : null;

  return (
    <section aria-labelledby="salon-naslov" className="pt-5 sm:pt-8">
      <nav aria-label="Putanja" className="mb-4 sm:mb-5">
        <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm text-sloth-ink/55">
          <li>
            <Link
              href="/istrazi"
              className="rounded font-medium transition-colors hover:text-sloth-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
            >
              Istraži
            </Link>
          </li>
          {city && (
            <li className="flex items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{city}</span>
            </li>
          )}
          <li className="flex min-w-0 items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate font-medium text-sloth-ink" aria-current="page">
              {business.name}
            </span>
          </li>
        </ol>
      </nav>

      <div className="grid gap-3 rounded-4xl bg-[#fffdf8] p-3 shadow-portal ring-1 ring-sloth-ink/5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        <ListingCover
          name={business.name}
          type={type}
          logoUrl={logoUrl}
          className="h-48 rounded-3xl sm:h-60 lg:h-auto lg:min-h-[340px]"
          logoClassName="h-24 w-24 rounded-[1.75rem] text-3xl sm:h-32 sm:w-32 sm:text-4xl"
        />

        <div className="flex min-w-0 flex-col justify-center gap-5 px-2 pb-3 pt-2 sm:px-4 lg:py-6 lg:pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sloth-ink/6 px-3 py-1.5 text-xs font-semibold text-sloth-ink">
              <BusinessTypeIcon type={type} className="h-3.5 w-3.5" />
              {PORTAL_TYPE_META[type].label}
            </span>
            <OpenStatus
              hours={hours}
              timezone={business.timezone}
              closures={closures}
              variant="pill"
              className="bg-white ring-1 ring-sloth-ink/10"
            />
          </div>

          <div className="min-w-0">
            <h1
              id="salon-naslov"
              className="wrap-break-word text-4xl font-semibold leading-[1.05] tracking-[-0.04em] text-sloth-ink sm:text-5xl sm:leading-none"
            >
              {business.name}
            </h1>
            {multi && (
              <p className="mt-2 text-lg font-medium text-sloth-ink/60">
                {business.location.name}
              </p>
            )}
          </div>

          {address && (
            <p className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm text-sloth-ink/70">
              <span className="flex min-w-0 items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sloth-clay" aria-hidden="true" />
                <span className="wrap-break-word">{address}</span>
              </span>
              {mapQuery && (
                <a
                  href={mapsHref(mapQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded font-semibold text-sloth-ink underline decoration-sloth-clay decoration-2 underline-offset-4 transition-colors hover:text-sloth-clay focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
                >
                  Otvori u kartama
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <BookButton className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-sloth-ink px-5 text-sm sm:px-8 font-semibold text-sloth-cream transition-colors hover:bg-sloth-clay focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2 max-sm:flex-1" />
            {phoneHref && (
              <a href={phoneHref} aria-label={`Nazovi ${business.name}`} className={iconButton}>
                <Phone className="h-5 w-5" aria-hidden="true" />
              </a>
            )}
            {contact?.email && (
              <a
                href={`mailto:${contact.email}`}
                aria-label={`Pošalji e-mail ${business.name}`}
                className={iconButton}
              >
                <Mail className="h-5 w-5" aria-hidden="true" />
              </a>
            )}
            <ShareButton title={business.name} />
          </div>
        </div>
      </div>
    </section>
  );
}

export function QuickFacts({ profile }: { profile: PortalProfile }) {
  const { catalog, team, stats } = profile;
  const { business } = catalog;
  const facts: Array<{ icon: typeof Wallet; label: string; value: string }> = [];

  if (stats.minPrice !== null) {
    facts.push({
      icon: Wallet,
      label: "Cijene",
      value: `od ${formatPortalPrice(stats.minPrice, business.currency)}`,
    });
  }
  if (stats.serviceCount > 0) {
    facts.push({
      icon: ListChecks,
      label: "Ponuda",
      value: `${stats.serviceCount} ${pluralHr(stats.serviceCount, "usluga", "usluge", "usluga")}`,
    });
  }
  if (team.length > 0) {
    facts.push({
      icon: Users,
      label: "Tim",
      value: `${team.length} ${pluralHr(team.length, "stručnjak", "stručnjaka", "stručnjaka")}`,
    });
  }
  facts.push({
    icon: CalendarClock,
    label: "Rezervacija",
    value: `do ${business.bookingHorizonDays} dana unaprijed`,
  });
  if (business.waitlist.enabled) {
    facts.push({ icon: BellRing, label: "Sve zauzeto?", value: "Lista čekanja" });
  }
  facts.push({ icon: Zap, label: "Odgovor", value: "Potvrda odmah" });

  return (
    <ul className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 md:grid-cols-3 xl:grid-cols-6">
      {facts.map(({ icon: Icon, label, value }) => (
        <li
          key={label}
          className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/70 p-3.5 ring-1 ring-sloth-ink/5"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sloth-clay/10 text-sloth-clay">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-sloth-ink/45">
              {label}
            </span>
            <span className="block text-sm font-semibold leading-tight text-sloth-ink">
              {value}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
