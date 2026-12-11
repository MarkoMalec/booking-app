import { prisma } from "../prisma.ts";
import { getPublicBookingCatalog } from "../public-booking/catalog.ts";
import type {
  PublicBookingCatalogDto,
  PublicBookingWorkerDto,
} from "../public-booking/contracts.ts";
import {
  portalBusinessType,
  type PortalBusinessType,
  type PortalClosure,
  type PortalOpeningHour,
} from "./types.ts";

export type PortalProfile = {
  catalog: PublicBookingCatalogDto;
  type: PortalBusinessType;
  logoUrl: string | null;
  /** Shown only when the business allows contact details on its booking page. */
  contact: { phone: string | null; email: string | null } | null;
  /** Street, postcode and city — what a map search needs. */
  mapQuery: string | null;
  /** The bare town name ("Zagreb"), without the postcode. */
  locality: string | null;
  postalCode: string | null;
  countryCode: string;
  hours: PortalOpeningHour[];
  closures: PortalClosure[];
  team: Array<Pick<PublicBookingWorkerDto, "id" | "name" | "image" | "bio" | "color">>;
  stats: {
    serviceCount: number;
    categoryCount: number;
    minPrice: number | null;
  };
};

/**
 * Everything the public profile of one location shows.
 *
 * The booking catalogue is read live (never from the portal cache): it drives
 * the booking form, so prices, services and staff must be current.
 */
export async function getPortalProfile(
  businessSlug: string,
  locationSlug: string,
): Promise<PortalProfile | null> {
  const catalog = await getPublicBookingCatalog(businessSlug, locationSlug);
  if (catalog?.business.location.slug !== locationSlug) return null;

  const now = new Date();
  const location = await prisma.location.findFirst({
    where: {
      slug: locationSlug,
      business: { slug: businessSlug },
      status: "ACTIVE",
      publicBookingEnabled: true,
    },
    select: {
      addressLine1: true,
      addressLine2: true,
      postalCode: true,
      city: true,
      countryCode: true,
      contactPhone: true,
      contactEmail: true,
      openingHours: {
        orderBy: { dayOfWeek: "asc" },
        select: { dayOfWeek: true, opensAt: true, closesAt: true, isClosed: true },
      },
      closures: {
        where: { endsAt: { gt: now } },
        orderBy: { startsAt: "asc" },
        take: 5,
        select: { startsAt: true, endsAt: true, reason: true },
      },
      business: {
        select: {
          settings: {
            select: {
              businessType: true,
              brandLogoUrl: true,
              contactEmail: true,
              contactPhone: true,
            },
          },
        },
      },
    },
  });
  if (!location) return null;

  const settings = location.business.settings;
  const services = catalog.categories.flatMap((category) => category.services);
  const prices = services.map((service) => service.price).filter((p) => p > 0);

  const team = new Map<number, PortalProfile["team"][number]>();
  for (const service of services) {
    for (const worker of service.workers) {
      if (!team.has(worker.id)) {
        team.set(worker.id, {
          id: worker.id,
          name: worker.name,
          image: catalog.business.appearance.showWorkerImages
            ? worker.image
            : null,
          bio: worker.bio,
          color: worker.color,
        });
      }
    }
  }

  const street = [location.addressLine1, location.addressLine2]
    .filter(Boolean)
    .join(", ");
  const town = [location.postalCode, location.city].filter(Boolean).join(" ");

  return {
    catalog,
    type: portalBusinessType(settings?.businessType ?? "OTHER"),
    logoUrl: settings?.brandLogoUrl ?? null,
    contact: catalog.business.appearance.showLocationContact
      ? {
          phone: location.contactPhone ?? settings?.contactPhone ?? null,
          email: location.contactEmail ?? settings?.contactEmail ?? null,
        }
      : null,
    mapQuery: [street, town].filter(Boolean).join(", ") || null,
    locality: location.city?.trim() ? location.city.trim() : null,
    postalCode: location.postalCode,
    countryCode: location.countryCode,
    hours: location.openingHours,
    closures: location.closures.map((closure) => ({
      startsAt: closure.startsAt.toISOString(),
      endsAt: closure.endsAt.toISOString(),
      reason: closure.reason,
    })),
    team: [...team.values()].sort((a, b) => a.name.localeCompare(b.name, "hr")),
    stats: {
      serviceCount: services.length,
      categoryCount: catalog.categories.filter((c) => c.services.length).length,
      minPrice: prices.length ? Math.min(...prices) : null,
    },
  };
}
