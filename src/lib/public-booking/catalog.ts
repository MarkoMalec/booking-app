import { prisma } from "../prisma.ts";
import type { PrismaClient } from "@prisma/client";
import {
  publicBusinessSlugSchema,
  publicLocationSlugSchema,
} from "./contracts.ts";
import type { PublicBookingCatalogDto } from "./contracts.ts";
import { bookingAppearanceFromSettings } from "./appearance.ts";
import {
  resolveEntitlements,
  SUBSCRIPTION_SELECT,
} from "../billing/entitlements.ts";

function publicLocation(location: {
  slug: string;
  name: string;
  addressLine1: string | null;
  addressLine2?: string | null;
  postalCode?: string | null;
  city: string | null;
  contactPhone: string | null;
}) {
  return {
    slug: location.slug,
    name: location.name,
    address:
      [location.addressLine1, location.addressLine2]
        .filter(Boolean)
        .join(", ") || null,
    city:
      [location.postalCode, location.city].filter(Boolean).join(" ") || null,
    contactPhone: location.contactPhone,
  };
}

export async function getPublicBookingCatalog(
  rawBusinessSlug: string,
  rawLocationSlug?: string,
  database: Pick<
    PrismaClient,
    "business" | "location" | "serviceCategory"
  > = prisma,
): Promise<PublicBookingCatalogDto | null> {
  const parsedSlug = publicBusinessSlugSchema.safeParse(rawBusinessSlug);
  if (!parsedSlug.success) return null;
  const parsedLocationSlug = rawLocationSlug
    ? publicLocationSlugSchema.safeParse(rawLocationSlug)
    : null;
  if (parsedLocationSlug && !parsedLocationSlug.success) return null;

  const business = await database.business.findUnique({
    where: { slug: parsedSlug.data },
    select: {
      slug: true,
      id: true,
      subscription: { select: SUBSCRIPTION_SELECT },
      settings: {
        select: {
          businessName: true,
          currency: true,
          bookingPrimaryColor: true,
          bookingBackgroundColor: true,
          bookingSurfaceColor: true,
          bookingBorderColor: true,
          bookingSummaryColor: true,
          bookingTextColor: true,
          bookingCornerRadius: true,
          bookingFontFamily: true,
          bookingDensity: true,
          bookingShowLocationContact: true,
          bookingShowWorkerImages: true,
          bookingCardShadow: true,
        },
      },
    },
  });

  if (!business?.settings) return null;
  const locations = await database.location.findMany({
    where: {
      businessId: business.id,
      status: "ACTIVE",
      publicBookingEnabled: true,
    },
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      addressLine1: true,
      addressLine2: true,
      postalCode: true,
      city: true,
      contactPhone: true,
    },
  });
  if (!locations.length) return null;
  const location = await database.location.findFirst({
    where: {
      businessId: business.id,
      status: "ACTIVE",
      publicBookingEnabled: true,
      ...(parsedLocationSlug?.success
        ? { slug: parsedLocationSlug.data }
        : { id: locations[0]?.id }),
    },
    select: {
      id: true,
      slug: true,
      name: true,
      addressLine1: true,
      addressLine2: true,
      postalCode: true,
      city: true,
      contactPhone: true,
      timezone: true,
      settings: true,
    },
  });
  if (!location?.settings) return null;
  const catalogStartsAt = new Date();
  const catalogEndsAt = new Date(
    catalogStartsAt.getTime() +
      location.settings.bookingHorizonDays * 24 * 60 * 60_000,
  );
  const categories = await database.serviceCategory.findMany({
    where: { businessId: business.id },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      services: {
        where: {
          locations: { some: { locationId: location.id, enabled: true } },
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          duration: true,
          price: true,
          locations: {
            where: { locationId: location.id },
            select: { priceOverride: true, durationOverride: true },
          },
          workers: {
            where: {
              worker: {
                status: "ACTIVE",
                OR: [
                  {
                    locationAssignments: {
                      some: {
                        locationId: location.id,
                        startsAt: { lt: catalogEndsAt },
                        OR: [
                          { endsAt: null },
                          { endsAt: { gt: catalogStartsAt } },
                        ],
                      },
                    },
                  },
                  {
                    transfers: {
                      some: {
                        destinationLocationId: location.id,
                        status: "APPROVED",
                        startsAt: { lt: catalogEndsAt },
                        endsAt: { gt: catalogStartsAt },
                      },
                    },
                  },
                ],
              },
            },
            select: {
              customDuration: true,
              customPrice: true,
              worker: {
                select: {
                  id: true,
                  color: true,
                  user: { select: { name: true, image: true, bio: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  return {
    version: "v1",
    business: {
      slug: business.slug,
      name: business.settings.businessName,
      contactPhone: location.contactPhone,
      address:
        [location.addressLine1, location.city].filter(Boolean).join(", ") ||
        null,
      currency: business.settings.currency,
      timezone: location.timezone,
      bookingHorizonDays: location.settings.bookingHorizonDays,
      minimumLeadMinutes: location.settings.minimumLeadMinutes,
      slotIntervalMinutes: location.settings.slotIntervalMinutes,
      multiServiceBookingMode: location.settings.multiServiceBookingMode,
      maxInterServiceWaitMinutes:
        location.settings.maxInterServiceWaitMinutes,
      locations: locations.map(publicLocation),
      location: publicLocation(location),
      appearance: bookingAppearanceFromSettings(business.settings),
      demoMode: !resolveEntitlements(business.subscription).features
        .publicBooking,
    },
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      services: category.services.map((service) => ({
        id: service.id,
        name: service.name,
        description: service.description,
        duration: service.locations[0]?.durationOverride ?? service.duration,
        price: service.locations[0]?.priceOverride ?? service.price,
        categoryId: category.id,
        workers: service.workers.map(({ worker, customDuration, customPrice }) => ({
          id: worker.id,
          name: worker.user.name ?? "Djelatnik",
          image: worker.user.image,
          bio: worker.user.bio,
          color: worker.color,
          customDuration:
            customDuration ??
            service.locations[0]?.durationOverride ??
            service.duration,
          customPrice:
            customPrice ??
            service.locations[0]?.priceOverride ??
            service.price,
        })),
      })),
    })),
  };
}
