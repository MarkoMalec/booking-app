import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { HoursCard } from "./hours-card";
import { mapsHref } from "./hero";
import type { PortalProfile } from "~/lib/portal/profile";

const card =
  "rounded-[1.75rem] bg-[#fffdf8] p-5 shadow-portal ring-1 ring-sloth-ink/5 sm:p-6";
const cardTitle = "text-lg font-semibold tracking-[-0.03em] text-sloth-ink";
const rowLink =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sloth-ink transition-colors hover:bg-sloth-ink/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay";

export function ProfileAside({ profile }: { profile: PortalProfile }) {
  const { catalog, contact, mapQuery, hours, closures } = profile;
  const { business } = catalog;
  const address = mapQuery ?? business.location.address;
  const others = business.locations.filter(
    (location) => location.slug !== business.location.slug,
  );
  const phone = contact?.phone ?? null;
  const email = contact?.email ?? null;

  return (
    <aside
      aria-label="Informacije o salonu"
      className="-m-2 space-y-4 p-2 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain portal-scroller"
    >
      <HoursCard hours={hours} closures={closures} timezone={business.timezone} />

      {Boolean(phone ?? email) && (
        <section aria-labelledby="kontakt-naslov" className={card}>
          <h2 id="kontakt-naslov" className={cardTitle}>
            Kontakt
          </h2>
          <div className="-mx-3 mt-3 space-y-0.5">
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={rowLink}>
                <Phone className="h-4 w-4 shrink-0 text-sloth-clay" aria-hidden="true" />
                <span className="min-w-0 wrap-break-word">{phone}</span>
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className={rowLink}>
                <Mail className="h-4 w-4 shrink-0 text-sloth-clay" aria-hidden="true" />
                <span className="min-w-0 break-all">{email}</span>
              </a>
            )}
          </div>
        </section>
      )}

      {address && (
        <section aria-labelledby="lokacija-naslov" className={card}>
          <h2 id="lokacija-naslov" className={cardTitle}>
            Lokacija
          </h2>
          <p className="mt-3 flex items-start gap-2 text-sm text-sloth-ink/70">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sloth-clay" aria-hidden="true" />
            <span className="wrap-break-word">{address}</span>
          </p>
          {mapQuery && (
            <a
              href={mapsHref(mapQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sloth-ink/6 px-4 py-2 text-sm font-semibold text-sloth-ink transition-colors hover:bg-sloth-ink hover:text-sloth-cream focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
            >
              Otvori u kartama
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="lokacije-naslov" className={card}>
          <h2 id="lokacije-naslov" className={cardTitle}>
            Ostale lokacije
          </h2>
          <ul className="-mx-3 mt-3 space-y-0.5">
            {others.map((location) => (
              <li key={location.slug}>
                <Link
                  href={`/istrazi/${business.slug}/${location.slug}`}
                  className={rowLink}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word">{location.name}</span>
                    {(location.address ?? location.city) && (
                      <span className="block wrap-break-word text-xs font-normal text-sloth-ink/55">
                        {[location.address, location.city].filter(Boolean).join(", ")}
                      </span>
                    )}
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-sloth-ink/40" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
