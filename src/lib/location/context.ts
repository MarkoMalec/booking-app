import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getAuthorizationActor,
  type AuthorizationActor,
} from "~/lib/authorization/actor";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";

export const ACTIVE_LOCATION_COOKIE = "booking-active-location";
export const ALL_LOCATIONS_VALUE = "all";

export type DashboardLocation = {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  status: "ACTIVE" | "ARCHIVED";
};

export type DashboardContext = {
  actor: AuthorizationActor;
  business: {
    id: string;
    slug: string;
    name: string;
  };
  locations: DashboardLocation[];
  activeLocation: DashboardLocation | null;
  isAllLocations: boolean;
};

export async function resolveDashboardContext(
  actor: AuthorizationActor,
): Promise<DashboardContext | null> {
  const business = await prisma.business.findUnique({
    where: { id: actor.businessId },
    select: {
      id: true,
      slug: true,
      settings: { select: { businessName: true } },
      locations: {
        where: { status: "ACTIVE" },
        orderBy: [{ name: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          slug: true,
          name: true,
          timezone: true,
          status: true,
        },
      },
    },
  });
  if (!business) return null;

  const locations = business.locations.filter((location) =>
    hasPermission(actor, PERMISSIONS.LOCATION_VIEW, {
      businessId: actor.businessId,
      locationId: location.id,
    }),
  );
  const cookieStore = await cookies();
  const requested = cookieStore.get(ACTIVE_LOCATION_COOKIE)?.value;
  const mayUseBusinessOverview =
    actor.businessRole === "OWNER" ||
    actor.locationMemberships.some(
      (membership) => membership.role === "MANAGER",
    );

  const requestedLocation = locations.find(
    (location) => location.id === requested || location.slug === requested,
  );
  const activeLocation =
    requested === ALL_LOCATIONS_VALUE && mayUseBusinessOverview
      ? null
      : (requestedLocation ?? locations[0] ?? null);

  return {
    actor,
    business: {
      id: business.id,
      slug: business.slug,
      name: business.settings?.businessName ?? "Poslovanje",
    },
    locations,
    activeLocation,
    isAllLocations: activeLocation === null && mayUseBusinessOverview,
  };
}

export const getDashboardPageContext = cache(async () => {
  const actor = await getAuthorizationActor();
  if (!actor) redirect("/prijava");
  const context = await resolveDashboardContext(actor);
  if (!context) redirect("/prijava?reason=staff-required");
  return context;
});

export async function getDashboardApiContext() {
  const actor = await getAuthorizationActor();
  if (!actor) return null;
  return resolveDashboardContext(actor);
}

export async function resolveBusinessDefaultLocation(businessId: string) {
  return prisma.location.findFirst({
    where: { businessId, status: "ACTIVE" },
    orderBy: [{ slug: "asc" }, { createdAt: "asc" }],
    include: {
      settings: true,
      openingHours: true,
    },
  });
}

export async function resolvePublicLocation(
  businessId: string,
  locationSlug?: string,
) {
  const where = {
    businessId,
    status: "ACTIVE" as const,
    publicBookingEnabled: true,
  };
  if (locationSlug) {
    return prisma.location.findFirst({
      where: { ...where, slug: locationSlug },
      include: { settings: true, openingHours: true },
    });
  }
  const locations = await prisma.location.findMany({
    where: {
      ...where,
    },
    orderBy: [{ createdAt: "asc" }],
    take: 2,
    include: { settings: true, openingHours: true },
  });
  return locations.length === 1 ? locations[0] : null;
}
