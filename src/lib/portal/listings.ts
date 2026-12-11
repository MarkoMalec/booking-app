import { unstable_cache } from "next/cache";
import { prisma } from "../prisma.ts";
import {
  resolveEntitlements,
  SUBSCRIPTION_SELECT,
} from "../billing/entitlements.ts";
import {
  portalBusinessType,
  type PortalCity,
  type PortalIndex,
  type PortalListing,
} from "./types.ts";

/** Invalidate with `revalidateTag(PORTAL_CACHE_TAG)` after catalogue edits. */
export const PORTAL_CACHE_TAG = "portal-index";

/**
 * How stale the directory may get without an explicit invalidation. Booking
 * itself never reads this cache — slots and prices on the booking form are
 * always live — so five minutes only affects what the directory shows.
 */
const PORTAL_REVALIDATE_SECONDS = 300;

const CLOSURE_LOOKAHEAD_DAYS = 30;

/**
 * Builds the portal directory: one listing per bookable location.
 *
 * A location is listed when it is active and takes public bookings, its
 * business' plan includes public booking (demo workspaces refuse bookings, so
 * listing them would only send visitors into a dead end), and at least one
 * service there has a worker who can perform it.
 */
async function loadPortalIndex(): Promise<PortalIndex> {
  const now = new Date();
  const closureHorizon = new Date(
    now.getTime() + CLOSURE_LOOKAHEAD_DAYS * 24 * 60 * 60_000,
  );

  const locations = await prisma.location.findMany({
    where: {
      status: "ACTIVE",
      publicBookingEnabled: true,
      archivedAt: null,
      business: { settings: { isNot: null } },
    },
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      timezone: true,
      createdAt: true,
      businessId: true,
      openingHours: {
        orderBy: { dayOfWeek: "asc" },
        select: { dayOfWeek: true, opensAt: true, closesAt: true, isClosed: true },
      },
      closures: {
        where: { endsAt: { gt: now }, startsAt: { lt: closureHorizon } },
        orderBy: { startsAt: "asc" },
        select: { startsAt: true, endsAt: true, reason: true },
      },
      business: {
        select: {
          slug: true,
          subscription: { select: SUBSCRIPTION_SELECT },
          settings: {
            select: {
              businessName: true,
              businessType: true,
              brandLogoUrl: true,
              currency: true,
            },
          },
        },
      },
      services: {
        where: { enabled: true, service: { archivedAt: null } },
        select: {
          priceOverride: true,
          durationOverride: true,
          service: {
            select: {
              id: true,
              name: true,
              price: true,
              duration: true,
              category: { select: { name: true } },
              workers: {
                where: { worker: { status: "ACTIVE", archivedAt: null } },
                select: { workerId: true },
              },
            },
          },
        },
      },
    },
  });

  const listed = locations.filter(
    (location) =>
      location.business.settings &&
      resolveEntitlements(location.business.subscription).features
        .publicBooking,
  );

  // Who can work where: a service only counts when someone assigned to the
  // location can perform it — the same rule the booking catalogue applies.
  const assignments = listed.length
    ? await prisma.workerLocationAssignment.findMany({
        where: {
          locationId: { in: listed.map((location) => location.id) },
          startsAt: { lte: closureHorizon },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          worker: { status: "ACTIVE", archivedAt: null },
        },
        select: { locationId: true, workerId: true },
      })
    : [];
  const workersByLocation = new Map<string, Set<number>>();
  for (const { locationId, workerId } of assignments) {
    const workers = workersByLocation.get(locationId) ?? new Set<number>();
    workers.add(workerId);
    workersByLocation.set(locationId, workers);
  }

  const locationsPerBusiness = new Map<string, number>();
  for (const location of listed) {
    locationsPerBusiness.set(
      location.businessId,
      (locationsPerBusiness.get(location.businessId) ?? 0) + 1,
    );
  }

  const listings: PortalListing[] = [];
  for (const location of listed) {
    const settings = location.business.settings!;
    const staff = workersByLocation.get(location.id) ?? new Set<number>();
    const bookable = location.services.filter(({ service }) =>
      service.workers.some(({ workerId }) => staff.has(workerId)),
    );
    if (bookable.length === 0) continue;

    const services = bookable
      .map(({ service, priceOverride, durationOverride }) => ({
        id: service.id,
        name: service.name,
        price: priceOverride ?? service.price,
        duration: durationOverride ?? service.duration,
        category: service.category?.name ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "hr"));
    const workingStaff = new Set(
      bookable.flatMap(({ service }) =>
        service.workers
          .map(({ workerId }) => workerId)
          .filter((workerId) => staff.has(workerId)),
      ),
    );
    const prices = services.map((service) => service.price).filter((p) => p > 0);

    listings.push({
      id: `${location.business.slug}/${location.slug}`,
      businessSlug: location.business.slug,
      locationSlug: location.slug,
      name: settings.businessName,
      locationName:
        (locationsPerBusiness.get(location.businessId) ?? 0) > 1
          ? location.name
          : null,
      type: portalBusinessType(settings.businessType),
      logoUrl: settings.brandLogoUrl,
      address:
        [location.addressLine1, location.addressLine2]
          .filter(Boolean)
          .join(", ") || null,
      city: location.city?.trim() ? location.city.trim() : null,
      timezone: location.timezone,
      currency: settings.currency,
      hours: location.openingHours,
      closures: location.closures.map((closure) => ({
        startsAt: closure.startsAt.toISOString(),
        endsAt: closure.endsAt.toISOString(),
        reason: closure.reason,
      })),
      minPrice: prices.length ? Math.min(...prices) : null,
      serviceCount: services.length,
      categories: [
        ...new Set(
          services
            .map((service) => service.category)
            .filter((name): name is string => Boolean(name)),
        ),
      ],
      workerCount: workingStaff.size,
      services,
      createdAt: location.createdAt.toISOString(),
    });
  }

  const cityCounts = new Map<string, number>();
  for (const listing of listings) {
    if (listing.city) {
      cityCounts.set(listing.city, (cityCounts.get(listing.city) ?? 0) + 1);
    }
  }
  const cities: PortalCity[] = [...cityCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "hr"));

  return { listings, cities, generatedAt: now.toISOString() };
}

export const getPortalIndex = unstable_cache(loadPortalIndex, ["portal-index-v1"], {
  tags: [PORTAL_CACHE_TAG],
  revalidate: PORTAL_REVALIDATE_SECONDS,
});
