/**
 * Contracts for the public portal (`/istrazi`): the directory of every
 * business that takes online bookings.
 *
 * Everything here is plain JSON — no `Date`s — because listings travel through
 * the data cache and across the server/client boundary unchanged.
 */

export const PORTAL_BUSINESS_TYPES = [
  "NAIL_SALON",
  "HAIR_SALON",
  "BARBER_SHOP",
  "BEAUTY_SALON",
  "SPA",
  "OTHER",
] as const;

export type PortalBusinessType = (typeof PORTAL_BUSINESS_TYPES)[number];

/** Short labels for chips and badges, plural headings for carousels. */
export const PORTAL_TYPE_META: Record<
  PortalBusinessType,
  { label: string; heading: string; blurb: string }
> = {
  NAIL_SALON: {
    label: "Nokti",
    heading: "Saloni za nokte",
    blurb: "Manikura, pedikura i nail art",
  },
  HAIR_SALON: {
    label: "Kosa",
    heading: "Frizerski saloni",
    blurb: "Šišanje, bojanje i styling",
  },
  BARBER_SHOP: {
    label: "Barber",
    heading: "Barbershopovi",
    blurb: "Fade, brada i klasično brijanje",
  },
  BEAUTY_SALON: {
    label: "Kozmetika",
    heading: "Kozmetički saloni",
    blurb: "Njega lica, depilacija i tretmani",
  },
  SPA: {
    label: "Spa",
    heading: "Spa i wellness",
    blurb: "Masaže i trenutak samo za vas",
  },
  OTHER: {
    label: "Ostalo",
    heading: "Ostali studiji",
    blurb: "Sve ostalo što se rezervira",
  },
};

export function portalBusinessType(value: string): PortalBusinessType {
  return (PORTAL_BUSINESS_TYPES as readonly string[]).includes(value)
    ? (value as PortalBusinessType)
    : "OTHER";
}

/** `dayOfWeek` follows `Date#getUTCDay`: 0 is Sunday. */
export type PortalOpeningHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export type PortalClosure = {
  startsAt: string;
  endsAt: string;
  reason: string | null;
};

export type PortalService = {
  id: number;
  name: string;
  price: number;
  duration: number;
  category: string | null;
};

export type PortalListing = {
  /** `businessSlug/locationSlug` — unique across the portal. */
  id: string;
  businessSlug: string;
  locationSlug: string;
  name: string;
  /** Set only when the business lists more than one location. */
  locationName: string | null;
  type: PortalBusinessType;
  logoUrl: string | null;
  address: string | null;
  city: string | null;
  timezone: string;
  currency: string;
  hours: PortalOpeningHour[];
  closures: PortalClosure[];
  minPrice: number | null;
  serviceCount: number;
  categories: string[];
  workerCount: number;
  services: PortalService[];
  createdAt: string;
};

export type PortalCity = { name: string; count: number };

export type PortalIndex = {
  listings: PortalListing[];
  cities: PortalCity[];
  generatedAt: string;
};

export function portalHref(
  listing: Pick<PortalListing, "businessSlug" | "locationSlug">,
  query?: Record<string, string>,
) {
  const base = `/istrazi/${listing.businessSlug}/${listing.locationSlug}`;
  if (!query || Object.keys(query).length === 0) return base;
  return `${base}?${new URLSearchParams(query).toString()}`;
}

export function formatPortalPrice(value: number, currency: string) {
  return new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPortalDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Croatian plural: 1 salon, 2 salona, 5 salona; 21 salon, 12 salona. */
export function pluralHr(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
