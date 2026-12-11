import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortalHeader } from "~/components/portal/portal-header";
import { ProfileAside } from "~/components/portal/profile/aside";
import { ProfileBookingProvider } from "~/components/portal/profile/booking-context";
import { BookingIsland, BookingPanel } from "~/components/portal/profile/booking-panel";
import { ProfileHero, QuickFacts } from "~/components/portal/profile/hero";
import { TeamSection } from "~/components/portal/profile/team-section";
import { getPortalProfile, type PortalProfile } from "~/lib/portal/profile";
import { PORTAL_TYPE_META, type PortalBusinessType } from "~/lib/portal/types";

export const dynamic = "force-dynamic";

type Params = { businessSlug: string; locationSlug: string };

const loadProfile = cache(getPortalProfile);

const SCHEMA_TYPES: Record<PortalBusinessType, string> = {
  NAIL_SALON: "NailSalon",
  HAIR_SALON: "HairSalon",
  BARBER_SHOP: "HairSalon",
  BEAUTY_SALON: "BeautySalon",
  SPA: "DaySpa",
  OTHER: "LocalBusiness",
};

const SCHEMA_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { businessSlug, locationSlug } = await params;
  const profile = await loadProfile(businessSlug, locationSlug);
  if (!profile) return { title: "Salon nije pronađen" };

  const { business } = profile.catalog;
  const title =
    business.locations.length > 1
      ? `${business.name} – ${business.location.name}`
      : business.name;
  const where = profile.mapQuery ?? business.location.address;
  const description = [PORTAL_TYPE_META[profile.type].label, where]
    .filter(Boolean)
    .join(" · ")
    .concat(". Rezervirajte online.");

  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    ...(business.demoMode ? { robots: { index: false } } : {}),
  };
}

function jsonLd(profile: PortalProfile) {
  const { business } = profile.catalog;
  const address = business.location.address;
  const city = profile.locality;
  const openingHours = profile.hours
    .filter((hour) => !hour.isClosed && hour.opensAt !== hour.closesAt)
    .map((hour) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: SCHEMA_DAYS[hour.dayOfWeek],
      opens: hour.opensAt,
      closes: hour.closesAt,
    }));

  const data = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPES[profile.type],
    name: business.name,
    ...(profile.logoUrl ? { image: profile.logoUrl } : {}),
    ...(address || city
      ? {
          address: {
            "@type": "PostalAddress",
            ...(address ? { streetAddress: address } : {}),
            ...(city ? { addressLocality: city } : {}),
            ...(profile.postalCode ? { postalCode: profile.postalCode } : {}),
            addressCountry: profile.countryCode,
          },
        }
      : {}),
    ...(profile.contact?.phone ? { telephone: profile.contact.phone } : {}),
    ...(openingHours.length ? { openingHoursSpecification: openingHours } : {}),
  };
  // `<` would let a business name close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default async function PortalProfilePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { businessSlug, locationSlug } = await params;
  const profile = await loadProfile(businessSlug, locationSlug);
  if (!profile) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(profile) }}
      />
      <PortalHeader withSearch />
      <ProfileBookingProvider catalog={profile.catalog}>
        <main className="pb-28">
          <div className="container">
            <ProfileHero profile={profile} />
            <QuickFacts profile={profile} />

            <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-12">
              <div className="min-w-0">
                <BookingPanel />
                <div className="hide-while-booking">
                  <TeamSection team={profile.team} />
                </div>
              </div>
              <div className="hide-while-booking lg:contents">
                <ProfileAside profile={profile} />
              </div>
            </div>
          </div>
        </main>
        <BookingIsland />
      </ProfileBookingProvider>
    </>
  );
}
