import { cache } from "react";
import { cookies } from "next/headers";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  getAuthorizationActor,
  type AuthorizationActor,
} from "~/lib/authorization/actor";
import { getBusinessEntitlements } from "~/lib/billing/access";
import type { Entitlements } from "~/lib/billing/entitlements";
import { getOnboardingState, ONBOARDING_PATH } from "~/lib/onboarding/status";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import {
  ACTIVE_LOCATION_COOKIE,
  ADMIN_ROUTE_BUSINESS_HEADER,
  ADMIN_ROUTE_LOCATION_HEADER,
  parseAdminPathname,
  type AdminRouteScope,
} from "~/lib/admin/routes";

export { ACTIVE_LOCATION_COOKIE } from "~/lib/admin/routes";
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
  /** What this business' plan currently permits. */
  entitlements: Entitlements;
  business: {
    id: string;
    slug: string;
    name: string;
    timezone: string;
  };
  locations: DashboardLocation[];
  activeLocation: DashboardLocation | null;
  isAllLocations: boolean;
};

export async function resolveDashboardContext(
  actor: AuthorizationActor,
  routeScope?: AdminRouteScope | null,
): Promise<DashboardContext | null> {
  const business = await prisma.business.findUnique({
    relationLoadStrategy: "join",
    where: { id: actor.businessId },
    select: {
      id: true,
      slug: true,
      settings: { select: { businessName: true, timezone: true } },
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
  if (routeScope && business.slug !== routeScope.businessSlug) return null;

  const entitlements = await getBusinessEntitlements(business.id);

  const locations = business.locations.filter((location) =>
    hasPermission(actor, PERMISSIONS.LOCATION_VIEW, {
      businessId: actor.businessId,
      locationId: location.id,
    }),
  );
  const requested =
    routeScope?.locationSlug ??
    (await cookies()).get(ACTIVE_LOCATION_COOKIE)?.value;
  const mayUseBusinessOverview =
    actor.businessRole === "OWNER" ||
    actor.locationMemberships.some(
      (membership) => membership.role === "MANAGER",
    );

  const requestedLocation = locations.find(
    (location) => location.id === requested || location.slug === requested,
  );
  if (
    routeScope?.locationSlug &&
    !requestedLocation &&
    !(requested === ALL_LOCATIONS_VALUE && mayUseBusinessOverview)
  ) {
    return null;
  }
  const activeLocation =
    requested === ALL_LOCATIONS_VALUE && mayUseBusinessOverview
      ? null
      : (requestedLocation ?? locations[0] ?? null);

  return {
    actor,
    entitlements,
    business: {
      id: business.id,
      slug: business.slug,
      name: business.settings?.businessName ?? "Poslovanje",
      timezone: business.settings?.timezone ?? "Europe/Zagreb",
    },
    locations,
    activeLocation,
    isAllLocations: activeLocation === null && mayUseBusinessOverview,
  };
}

async function dashboardScopeFromHeaders() {
  const requestHeaders = await headers();
  const businessSlug = requestHeaders.get(ADMIN_ROUTE_BUSINESS_HEADER);
  const locationSlug = requestHeaders.get(ADMIN_ROUTE_LOCATION_HEADER);
  if (!businessSlug) return null;
  return { businessSlug, locationSlug: locationSlug ?? undefined };
}

/**
 * Where to send a user who has no usable actor -- somewhere they can act,
 * rather than back to the sign-in page they just came from. A freshly
 * registered owner has no membership yet, and bouncing them to `/prijava`
 * would loop forever.
 */
async function missingActorDestination(): Promise<string> {
  const state = await getOnboardingState();
  if (state.status === "ANONYMOUS") return "/prijava";
  if (state.status === "NEEDS_WORKSPACE") return ONBOARDING_PATH;
  return "/prijava?reason=staff-required";
}

export const getDashboardPageContext = cache(async () => {
  const actor = await getAuthorizationActor();
  if (!actor) redirect(await missingActorDestination());
  const routeScope = await dashboardScopeFromHeaders();
  const context = await resolveDashboardContext(actor, routeScope);
  if (!context && routeScope) notFound();
  if (!context) redirect(await missingActorDestination());
  return context;
});

export async function getDashboardApiContext() {
  const actor = await getAuthorizationActor();
  if (!actor) return null;
  const requestHeaders = await headers();
  const explicitBusinessSlug = requestHeaders.get(ADMIN_ROUTE_BUSINESS_HEADER);
  const explicitLocationSlug = requestHeaders.get(ADMIN_ROUTE_LOCATION_HEADER);
  let routeScope: AdminRouteScope | null = explicitBusinessSlug
    ? {
        businessSlug: explicitBusinessSlug,
        locationSlug: explicitLocationSlug ?? undefined,
      }
    : null;

  if (!routeScope) {
    const referrer = requestHeaders.get("referer");
    if (referrer) {
      try {
        routeScope = parseAdminPathname(new URL(referrer).pathname);
      } catch {
        routeScope = null;
      }
    }
  }

  return resolveDashboardContext(actor, routeScope);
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
