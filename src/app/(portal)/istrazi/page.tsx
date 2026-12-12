import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BellRing, CalendarCheck2, Search, UserRoundCheck } from "lucide-react";
import { PortalCategoryTiles } from "~/components/portal/category-tiles";
import { PortalHeader } from "~/components/portal/portal-header";
import { PortalListingRail } from "~/components/portal/listing-rail";
import { PortalSearchBar } from "~/components/portal/search-bar";
import { getPortalIndex } from "~/lib/portal/listings";
import { PORTAL_BUSINESS_TYPES, PORTAL_TYPE_META, pluralHr } from "~/lib/portal/types";

export const metadata: Metadata = {
  title: "Istraži salone i rezerviraj termin",
  description:
    "Pronađite salon za nokte, frizera, barbera, kozmetičara ili spa u svom gradu, usporedite usluge i cijene i rezervirajte termin online — bez poziva.",
};

/**
 * Below this many listings, per-type rails would mostly repeat the cards the
 * "Istaknuto" rail already shows, so only that one is rendered.
 */
const TYPE_RAILS_FROM = 8;

export default async function PortalHomePage() {
  const index = await getPortalIndex();
  const total = index.listings.length;
  const serviceTotal = index.listings.reduce((sum, listing) => sum + listing.serviceCount, 0);
  const typesPresent = PORTAL_BUSINESS_TYPES.filter((type) =>
    index.listings.some((listing) => listing.type === type),
  );
  const showTypeRails = total >= TYPE_RAILS_FROM;

  return (
    <>
      {/* Transparent here: the hero glow runs up behind the header instead of stopping at its edge. */}
      <PortalHeader className="bg-transparent supports-backdrop-filter:bg-transparent" />
      <main>
        {/* ------------------------------ Hero ------------------------------ */}
        {/* -mt-16 pulls the hero under the h-16 sticky header; padding adds it back. */}
        <section className="relative isolate -mt-16 overflow-hidden pb-16 pt-26 sm:pb-24 sm:pt-32">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            {/* Radial gradients instead of blurred blobs: blur filters show hard edges where they get clipped. */}
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "radial-gradient(ellipse 38rem 30rem at 36% 12%, rgb(216 111 61 / 0.18), transparent 70%), radial-gradient(ellipse 36rem 30rem at 62% 18%, rgb(154 185 174 / 0.32), transparent 70%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-sloth-cream" />
          </div>

          <div className="container flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-sloth-ink/10 bg-white/40 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-sloth-ink/55 backdrop-blur-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-sloth-clay" aria-hidden="true" />
              Rezervacije bez žurbe
            </span>
            <h1 className="mt-6 max-w-4xl text-balance text-[2.6rem] font-semibold leading-[1.02] tracking-tighter text-sloth-ink sm:text-6xl lg:text-7xl sm:leading-none lg:leading-none">
              Vaš sljedeći termin,{" "}
              <span className="relative whitespace-nowrap text-sloth-clay">
                bez ijednog poziva
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 12"
                  preserveAspectRatio="none"
                  className="absolute -bottom-2 left-0 h-3 w-full text-sloth-clay/40"
                >
                  <path d="M2 9C60 3 140 2 298 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
              .
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-base leading-7 text-sloth-ink/60 sm:text-lg sm:leading-7">
              Pronađite salon, barbera ili studio u svom gradu, usporedite usluge i cijene
              i odaberite slobodan termin — u bilo koje doba dana.
            </p>

            <PortalSearchBar className="mt-10 max-w-3xl" />
            <PortalCategoryTiles className="mt-5 max-w-3xl" />

            {total > 0 && (
              <dl className="mt-10 grid grid-cols-3 divide-x divide-sloth-ink/10 rounded-3xl border border-sloth-ink/[0.07] bg-white/40 px-2 py-4 backdrop-blur-xs sm:px-6">
                {[
                  { value: total, label: pluralHr(total, "salon", "salona", "salona") },
                  { value: serviceTotal, label: pluralHr(serviceTotal, "usluga", "usluge", "usluga") },
                  {
                    value: Math.max(index.cities.length, 1),
                    label: pluralHr(Math.max(index.cities.length, 1), "grad", "grada", "gradova"),
                  },
                ].map((stat) => (
                  <div key={stat.label} className="px-4 sm:px-8">
                    <dt className="sr-only">{stat.label}</dt>
                    <dd className="text-2xl font-semibold tracking-[-0.04em] text-sloth-ink sm:text-3xl">
                      {stat.value}
                    </dd>
                    <dd className="text-xs text-sloth-ink/50">{stat.label}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        {total === 0 ? (
          <section className="container">
            <div className="mx-auto flex max-w-lg flex-col items-center rounded-4xl bg-white/60 px-6 py-12 text-center ring-1 ring-sloth-ink/6">
              <Image src="/assets/sloth-poses/sloth-waving.png" alt="" width={144} height={144} className="h-36 w-36 object-contain" />
              <h2 className="mt-4 text-2xl font-semibold tracking-[-0.04em]">Prvi saloni stižu uskoro</h2>
              <p className="mt-2 text-sm text-sloth-ink/55">
                Imenik se tek puni. Vodite salon? Budite među prvima koje će klijenti ovdje pronaći.
              </p>
              <Link
                href="/registracija"
                className="mt-6 rounded-full bg-sloth-ink px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-sloth-clay"
              >
                Dodaj svoj salon
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-14 sm:space-y-20">
            <PortalListingRail
              eyebrow="Istaknuto"
              title="Rezervirajte u svom gradu"
              description="Saloni s online rezervacijama — slobodne termine vidite odmah."
              limit={16}
            />

            {typesPresent.length > 1 && (
              <section className="container" aria-labelledby="portal-types-title">
                <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-sloth-ink/45">
                  <span className="h-1.5 w-1.5 rounded-full bg-sloth-clay" aria-hidden="true" />
                  Kategorije
                </p>
                <h2 id="portal-types-title" className="mb-6 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
                  Što vam treba danas?
                </h2>
                <PortalCategoryTiles variant="tiles" />
              </section>
            )}

            {showTypeRails &&
              typesPresent.map((type) => (
                <PortalListingRail
                  key={type}
                  title={PORTAL_TYPE_META[type].heading}
                  description={PORTAL_TYPE_META[type].blurb}
                  type={type}
                  minItems={2}
                />
              ))}

            {showTypeRails && (
              <PortalListingRail eyebrow="Tek stigli" title="Novo na sloth." order="newest" limit={10} minItems={4} />
            )}
          </div>
        )}

        {/* --------------------------- How it works --------------------------- */}
        <section className="container mt-24 sm:mt-32" aria-labelledby="portal-how-title">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-sloth-ink/45">
                <span className="h-1.5 w-1.5 rounded-full bg-sloth-clay" aria-hidden="true" />
                Kako funkcionira
              </p>
              <h2 id="portal-how-title" className="text-balance text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl sm:leading-none">
                Od ideje do termina za manje od minute.
              </h2>
            </div>
            <p className="max-w-lg text-pretty text-sloth-ink/60 lg:justify-self-end">
              Bez registracije, bez čekanja na liniji i bez dopisivanja. Salon odmah dobiva vašu
              rezervaciju, a vi potvrdu e-poštom s poveznicom za izmjenu ili otkazivanje.
            </p>
          </div>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: "Pronađite",
                text: "Pretražite po salonu, usluzi ili adresi i odmah vidite tko je otvoren.",
              },
              {
                icon: CalendarCheck2,
                title: "Odaberite termin",
                text: "Usluga, stručnjak i vrijeme — samo stvarno slobodni termini, uživo.",
              },
              {
                icon: UserRoundCheck,
                title: "Dođite opušteno",
                text: "Potvrda stiže odmah. Planovi se promijenili? Otkažite jednim klikom.",
              },
            ].map((step, position) => (
              <li
                key={step.title}
                className="relative overflow-hidden rounded-[1.75rem] bg-white/70 p-6 ring-1 ring-sloth-ink/6"
              >
                <span className="absolute right-5 top-4 text-6xl font-semibold tracking-[-0.06em] text-sloth-ink/6">
                  0{position + 1}
                </span>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sloth-sand text-sloth-clay">
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-8 text-lg font-semibold tracking-[-0.02em]">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-sloth-ink/60">{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 inline-flex items-center gap-2 text-xs text-sloth-ink/45">
            <BellRing className="h-3.5 w-3.5 text-sloth-clay" aria-hidden="true" />
            Nema slobodnog termina? Mnogi saloni nude listu čekanja i javljaju se čim se termin oslobodi.
          </p>
        </section>

        {/* ---------------------------- For salons ---------------------------- */}
        <section className="mt-24 px-2 sm:mt-32 sm:px-4" aria-labelledby="portal-business-title">
          <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-sloth-ink text-sloth-sand sm:rounded-[3.5rem]">
            <div aria-hidden="true" className="absolute -right-24 top-1/2 -z-10 h-120 w-120 -translate-y-1/2 rounded-full border border-sloth-sand/10" />
            <div aria-hidden="true" className="absolute -right-4 top-1/2 -z-10 h-72 w-[18rem] -translate-y-1/2 rounded-full border border-sloth-sand/10" />
            <div className="container grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1fr_auto]">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-sloth-sand/15 bg-sloth-sand/5 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-sloth-sand/60">
                  <span className="h-1.5 w-1.5 rounded-full bg-sloth-clay" aria-hidden="true" />
                  Za salone
                </span>
                <h2 id="portal-business-title" className="mt-6 text-balance text-3xl font-semibold leading-tight tracking-[-0.04em] text-white sm:text-5xl sm:leading-none">
                  Neka vas novi klijenti pronađu dok vi radite.
                </h2>
                <p className="mt-4 max-w-xl text-pretty text-sloth-sand/65">
                  Vaš profil, usluge i slobodni termini — ovdje, na vašoj web stranici i u vašem
                  rasporedu. Jedan kalendar, nula dvostrukih rezervacija.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href="/registracija"
                    className="inline-flex items-center gap-2 rounded-full bg-sloth-clay px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
                  >
                    Dodaj svoj salon
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/"
                    className="inline-flex items-center rounded-full border border-sloth-sand/20 px-6 py-3 text-sm font-semibold text-sloth-sand transition-colors hover:bg-sloth-sand/10"
                  >
                    Kako sloth. radi
                  </Link>
                </div>
              </div>
              <Image
                src="/assets/sloth-poses/sloth-waving.png"
                alt=""
                width={300}
                height={300}
                className="mx-auto hidden h-64 w-64 object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.35)] lg:block xl:h-72 xl:w-72"
              />
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
