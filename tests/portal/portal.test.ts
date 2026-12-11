import assert from "node:assert/strict";
import test from "node:test";
import { portalOpenStatus } from "../../src/lib/portal/hours.js";
import {
  normalizeSearchText,
  searchListings,
  searchServices,
  type PortalSearchFilters,
} from "../../src/lib/portal/search.js";
import { pluralHr, type PortalListing } from "../../src/lib/portal/types.js";

const weekdays = (opensAt: string, closesAt: string) =>
  [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, opensAt, closesAt, isClosed: false }));

// 2026-11-09 is a Monday. Zagreb is UTC+1 in November.
const mondayAt = (hhmm: string) => new Date(`2026-11-09T${hhmm}:00+01:00`);

void test("open status reads the business' own wall clock", () => {
  const hours = weekdays("08:00", "20:00");
  assert.deepEqual(portalOpenStatus(hours, "Europe/Zagreb", mondayAt("10:00")), {
    open: true,
    label: "Otvoreno do 20:00",
    closingSoon: false,
  });
  assert.equal(portalOpenStatus(hours, "Europe/Zagreb", mondayAt("19:30")).closingSoon, true);
  assert.equal(portalOpenStatus(hours, "Europe/Zagreb", mondayAt("07:00")).label, "Otvara u 08:00");
  assert.equal(portalOpenStatus(hours, "Europe/Zagreb", mondayAt("21:00")).label, "Otvara sutra u 08:00");
  // 08:30 in Zagreb is 07:30 in London: open in one city, not yet in the other.
  assert.equal(portalOpenStatus(hours, "Europe/Zagreb", mondayAt("08:30")).open, true);
  assert.equal(portalOpenStatus(hours, "Europe/London", mondayAt("08:30")).open, false);
});

void test("open status skips closed days and honours closures", () => {
  const hours = weekdays("09:00", "17:00");
  const friday = new Date("2026-11-13T18:00:00+01:00");
  assert.equal(portalOpenStatus(hours, "Europe/Zagreb", friday).label, "Otvara pon u 09:00");

  const closure = [{ startsAt: "2026-11-09T00:00:00+01:00", endsAt: "2026-11-10T00:00:00+01:00", reason: null }];
  const status = portalOpenStatus(hours, "Europe/Zagreb", mondayAt("10:00"), closure);
  assert.equal(status.open, false);
  assert.equal(status.label, "Otvara sutra u 09:00");
  assert.equal(portalOpenStatus([], "Europe/Zagreb", mondayAt("10:00")).label, "Trenutno zatvoreno");
});

void test("hours past midnight belong to the day they open on", () => {
  const hours = [{ dayOfWeek: 1, opensAt: "20:00", closesAt: "02:00", isClosed: false }];
  assert.equal(portalOpenStatus(hours, "Europe/Zagreb", mondayAt("23:00")).open, true);
  const tuesdayNight = new Date("2026-11-10T01:00:00+01:00");
  assert.deepEqual(portalOpenStatus(hours, "Europe/Zagreb", tuesdayNight), {
    open: true,
    label: "Otvoreno do 02:00",
    closingSoon: true,
  });
});

function listing(overrides: Partial<PortalListing>): PortalListing {
  return {
    id: "a/b",
    businessSlug: "a",
    locationSlug: "b",
    name: "Salon",
    locationName: null,
    type: "OTHER",
    logoUrl: null,
    address: null,
    city: "Zagreb",
    timezone: "Europe/Zagreb",
    currency: "EUR",
    hours: weekdays("08:00", "20:00"),
    closures: [],
    minPrice: 10,
    serviceCount: 1,
    categories: [],
    workerCount: 1,
    services: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

const barber = listing({
  id: "brk/centar",
  name: "Brko Barber",
  type: "BARBER_SHOP",
  address: "Ilica 5",
  minPrice: 15,
  services: [
    { id: 1, name: "Muško šišanje", price: 15, duration: 30, category: "Kosa" },
    { id: 2, name: "Uređivanje brade", price: 12, duration: 20, category: "Brada" },
  ],
});
const nails = listing({
  id: "nk/split",
  name: "Nokti Đurđa",
  type: "NAIL_SALON",
  city: "Split",
  minPrice: 25,
  services: [{ id: 3, name: "Gel lak", price: 25, duration: 60, category: "Manikura" }],
});

const filters = (overrides: Partial<PortalSearchFilters> = {}): PortalSearchFilters => ({
  query: "",
  city: null,
  type: null,
  openNow: false,
  sort: "recommended",
  now: null,
  ...overrides,
});

void test("search ignores case and Croatian diacritics", () => {
  assert.equal(normalizeSearchText("  Šišanje & ĐURĐA "), "sisanje djurdja");
  const hits = searchListings([barber, nails], filters({ query: "sisanje" }));
  assert.deepEqual(hits.map((hit) => hit.listing.id), ["brk/centar"]);
  assert.deepEqual(hits[0]!.matchedServices.map((service) => service.id), [1]);
  assert.equal(searchListings([barber, nails], filters({ query: "djurdja" })).length, 1);
});

void test("every query word must match, and filters narrow results", () => {
  assert.equal(searchListings([barber, nails], filters({ query: "brada ilica" })).length, 1);
  assert.equal(searchListings([barber, nails], filters({ query: "brada split" })).length, 0);
  assert.deepEqual(
    searchListings([barber, nails], filters({ city: "Split" })).map((hit) => hit.listing.id),
    ["nk/split"],
  );
  assert.deepEqual(
    searchListings([barber, nails], filters({ type: "BARBER_SHOP" })).map((hit) => hit.listing.id),
    ["brk/centar"],
  );
  assert.deepEqual(
    searchListings([barber, nails], filters({ sort: "price-desc" })).map((hit) => hit.listing.id),
    ["nk/split", "brk/centar"],
  );
});

void test("open-now filter uses the supplied clock", () => {
  const closedNow = listing({ id: "c/d", hours: [] });
  const hits = searchListings([barber, closedNow], filters({ openNow: true, now: mondayAt("10:00") }));
  assert.deepEqual(hits.map((hit) => hit.listing.id), ["brk/centar"]);
});

void test("service search lists matching services across salons", () => {
  assert.deepEqual(searchServices([barber, nails], filters()), []);
  const hits = searchServices([barber, nails], filters({ query: "gel" }));
  assert.deepEqual(hits.map((hit) => hit.service.id), [3]);
});

void test("croatian plurals", () => {
  assert.deepEqual(
    [1, 2, 5, 11, 12, 21, 22, 25].map((n) => pluralHr(n, "salon", "salona", "salona!")),
    ["salon", "salona", "salona!", "salona!", "salona!", "salon", "salona", "salona!"],
  );
});
