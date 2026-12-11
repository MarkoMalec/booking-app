import { portalOpenStatus } from "./hours.ts";
import {
  PORTAL_TYPE_META,
  type PortalBusinessType,
  type PortalListing,
  type PortalService,
} from "./types.ts";

/**
 * Portal search, kept pure so it runs the same in the browser today and in a
 * route handler once the directory outgrows a single cached payload.
 *
 * Matching is accent- and case-insensitive ("sisanje" finds "Šišanje") and
 * every word of the query must match somewhere — name, address, city, type,
 * category or service — so adding a word only ever narrows the results.
 */

export type PortalSort = "recommended" | "price-asc" | "price-desc" | "name";

export type PortalSearchFilters = {
  query: string;
  city: string | null;
  type: PortalBusinessType | null;
  openNow: boolean;
  sort: PortalSort;
  now: Date | null;
};

export type PortalListingHit = {
  listing: PortalListing;
  score: number;
  /** Services the query pointed at, best first. Empty for a blank query. */
  matchedServices: PortalService[];
};

export type PortalServiceHit = {
  listing: PortalListing;
  service: PortalService;
  score: number;
};

export function normalizeSearchText(value: string) {
  return value
    .toLocaleLowerCase("hr")
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function searchTokens(query: string) {
  return normalizeSearchText(query).split(" ").filter(Boolean);
}

/** 3 for a word that starts the text, 2 for a word start, 1 for a substring. */
function tokenScore(haystack: string, token: string) {
  if (!haystack) return 0;
  if (haystack.startsWith(token)) return 3;
  if (haystack.includes(` ${token}`)) return 2;
  if (haystack.includes(token)) return 1;
  return 0;
}

type PreparedListing = {
  listing: PortalListing;
  name: string;
  place: string;
  type: string;
  categories: string;
  services: Array<{ service: PortalService; text: string }>;
};

const prepared = new WeakMap<PortalListing, PreparedListing>();

function prepare(listing: PortalListing): PreparedListing {
  const cached = prepared.get(listing);
  if (cached) return cached;
  const meta = PORTAL_TYPE_META[listing.type];
  const value: PreparedListing = {
    listing,
    name: normalizeSearchText(
      [listing.name, listing.locationName].filter(Boolean).join(" "),
    ),
    place: normalizeSearchText(
      [listing.address, listing.city].filter(Boolean).join(" "),
    ),
    type: normalizeSearchText(`${meta.label} ${meta.heading} ${meta.blurb}`),
    categories: normalizeSearchText(listing.categories.join(" ")),
    services: listing.services.map((service) => ({
      service,
      text: normalizeSearchText(`${service.name} ${service.category ?? ""}`),
    })),
  };
  prepared.set(listing, value);
  return value;
}

function passesFilters(listing: PortalListing, filters: PortalSearchFilters) {
  if (filters.city && listing.city !== filters.city) return false;
  if (filters.type && listing.type !== filters.type) return false;
  if (filters.openNow && filters.now) {
    return portalOpenStatus(
      listing.hours,
      listing.timezone,
      filters.now,
      listing.closures,
    ).open;
  }
  return true;
}

/** Richer, cheaper, then alphabetical: a stable default without fake ratings. */
function recommendedOrder(a: PortalListing, b: PortalListing) {
  return (
    b.serviceCount - a.serviceCount ||
    b.workerCount - a.workerCount ||
    a.name.localeCompare(b.name, "hr")
  );
}

function priceOrder(a: number | null, b: number | null, direction: 1 | -1) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * direction;
}

export function searchListings(
  listings: PortalListing[],
  filters: PortalSearchFilters,
): PortalListingHit[] {
  const tokens = searchTokens(filters.query);
  const hits: PortalListingHit[] = [];

  for (const listing of listings) {
    if (!passesFilters(listing, filters)) continue;
    if (tokens.length === 0) {
      hits.push({ listing, score: 0, matchedServices: [] });
      continue;
    }

    const entry = prepare(listing);
    let score = 0;
    let matchesAll = true;
    const serviceScores = new Map<number, number>();

    for (const token of tokens) {
      const listingScore = Math.max(
        tokenScore(entry.name, token) * 4,
        tokenScore(entry.type, token) * 2,
        tokenScore(entry.categories, token) * 2,
        tokenScore(entry.place, token),
      );
      let bestService = 0;
      for (const { service, text } of entry.services) {
        const value = tokenScore(text, token);
        if (!value) continue;
        bestService = Math.max(bestService, value);
        serviceScores.set(service.id, (serviceScores.get(service.id) ?? 0) + value);
      }
      const best = Math.max(listingScore, bestService * 2);
      if (!best) {
        matchesAll = false;
        break;
      }
      score += best;
    }
    if (!matchesAll) continue;

    const matchedServices = entry.services
      .filter(({ service }) => serviceScores.has(service.id))
      .sort(
        (a, b) =>
          (serviceScores.get(b.service.id) ?? 0) -
            (serviceScores.get(a.service.id) ?? 0) ||
          a.service.price - b.service.price,
      )
      .map(({ service }) => service);

    hits.push({ listing, score, matchedServices });
  }

  return hits.sort((a, b) => {
    switch (filters.sort) {
      case "price-asc":
        return priceOrder(a.listing.minPrice, b.listing.minPrice, 1);
      case "price-desc":
        return priceOrder(a.listing.minPrice, b.listing.minPrice, -1);
      case "name":
        return a.listing.name.localeCompare(b.listing.name, "hr");
      default:
        return b.score - a.score || recommendedOrder(a.listing, b.listing);
    }
  });
}

/**
 * Every bookable service across the portal that matches the query — the
 * "I want a gel manicure, where?" view. A blank query lists nothing: there is
 * no meaningful order for every service in the city at once.
 */
export function searchServices(
  listings: PortalListing[],
  filters: PortalSearchFilters,
  limit = 60,
): PortalServiceHit[] {
  const tokens = searchTokens(filters.query);
  if (tokens.length === 0) return [];
  const hits: PortalServiceHit[] = [];

  for (const listing of listings) {
    if (!passesFilters(listing, filters)) continue;
    const entry = prepare(listing);
    for (const { service, text } of entry.services) {
      let score = 0;
      for (const token of tokens) {
        const value = Math.max(
          tokenScore(text, token) * 2,
          tokenScore(entry.name, token),
        );
        if (!value) {
          score = 0;
          break;
        }
        score += value;
      }
      if (score) hits.push({ listing, service, score });
    }
  }

  return hits
    .sort((a, b) => {
      switch (filters.sort) {
        case "price-desc":
          return b.service.price - a.service.price;
        case "name":
          return a.service.name.localeCompare(b.service.name, "hr");
        case "price-asc":
          return a.service.price - b.service.price;
        default:
          return b.score - a.score || a.service.price - b.service.price;
      }
    })
    .slice(0, limit);
}

/** Service names worth suggesting while the visitor types. */
export function popularServiceNames(listings: PortalListing[], limit = 8) {
  const counts = new Map<string, { name: string; count: number }>();
  for (const listing of listings) {
    for (const service of listing.services) {
      const key = normalizeSearchText(service.name);
      const current = counts.get(key);
      if (current) current.count += 1;
      else counts.set(key, { name: service.name, count: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "hr"))
    .slice(0, limit)
    .map((entry) => entry.name);
}
