import type { Prisma } from "@prisma/client";
import type { BookingEmailData } from "~/emails/types";
import { env } from "~/env";
import { prisma } from "~/lib/prisma";
import type { BookingEmailContext } from "~/lib/email/bookingEmailData";
import { parseOfferSegments } from "~/lib/waitlist/contracts";

/**
 * Turns a waiting-list entry (or one offer made to it) into the payload the
 * three WAITLIST_* templates consume.
 *
 * Self-service links can only be built from the raw token, which exists exactly
 * once -- at creation. Callers that hold one pass it in; callers that do not
 * simply get an e-mail without a link, which is correct for a request that is
 * already closed.
 */

const entrySelect = {
  id: true,
  businessId: true,
  locationId: true,
  name: true,
  email: true,
  note: true,
  serviceIds: true,
  earliestDate: true,
  latestDate: true,
  daysOfWeek: true,
  earliestTime: true,
  latestTime: true,
  closedReason: true,
  worker: { select: { user: { select: { name: true } } } },
  location: {
    select: {
      slug: true,
      name: true,
      addressLine1: true,
      city: true,
      contactPhone: true,
      timezone: true,
    },
  },
  business: {
    select: {
      slug: true,
      settings: {
        select: {
          businessName: true,
          currency: true,
          contactPhone: true,
          contactEmail: true,
        },
      },
    },
  },
} satisfies Prisma.WaitlistEntrySelect;

function appOrigin() {
  const configured = env.APP_URL ?? env.AUTH_URL;
  return configured ? configured.replace(/\/+$/, "") : null;
}

/** Midday keeps a calendar date on the same day in every time zone. */
function calendarInstant(value: Date) {
  return `${value.toISOString().slice(0, 10)}T12:00:00.000Z`;
}

export type WaitlistEmailTarget = { entryId: string } | { offerId: string };

export async function buildWaitlistEmailData(
  target: WaitlistEmailTarget,
  tokens: { manageToken?: string; offerToken?: string } = {},
): Promise<
  | (BookingEmailContext & {
      waitlistEntryId: string;
      exclusive: boolean;
      hasSlot: boolean;
    })
  | null
> {
  const offer =
    "offerId" in target
      ? await prisma.waitlistOffer.findUnique({
          where: { id: target.offerId },
          select: {
            startTime: true,
            endTime: true,
            segments: true,
            totalPrice: true,
            expiresAt: true,
            holdsSlot: true,
            entry: { select: entrySelect },
          },
        })
      : null;
  if ("offerId" in target && !offer) return null;

  const entry =
    offer?.entry ??
    (await prisma.waitlistEntry.findUnique({
      where: { id: (target as { entryId: string }).entryId },
      select: entrySelect,
    }));
  if (!entry?.business.settings) return null;

  const segments = offer ? parseOfferSegments(offer.segments) : [];
  const serviceIds = [
    ...new Set([
      ...entry.serviceIds,
      ...segments.map((segment) => segment.serviceId),
    ]),
  ];
  const [services, workers] = await Promise.all([
    prisma.service.findMany({
      where: { id: { in: serviceIds }, businessId: entry.businessId },
      select: { id: true, name: true },
    }),
    segments.length
      ? prisma.worker.findMany({
          where: {
            id: { in: [...new Set(segments.map((s) => s.workerId))] },
            businessId: entry.businessId,
          },
          select: { id: true, user: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const workerName = new Map(
    workers.map((w) => [w.id, w.user.name ?? "Djelatnik"]),
  );

  const origin = appOrigin();
  const { settings, slug } = entry.business;
  const address =
    [entry.location.addressLine1, entry.location.city]
      .filter(Boolean)
      .join(", ") || null;
  const offerUrl =
    origin && tokens.offerToken
      ? `${origin}/lista-cekanja/ponuda?token=${encodeURIComponent(tokens.offerToken)}`
      : null;
  const manageUrl =
    origin && tokens.manageToken
      ? `${origin}/lista-cekanja/zahtjev?token=${encodeURIComponent(tokens.manageToken)}`
      : null;

  const data: BookingEmailData = {
    business: {
      name: settings.businessName,
      timezone: entry.location.timezone,
      currency: settings.currency,
      contactPhone: entry.location.contactPhone ?? settings.contactPhone,
      contactEmail: settings.contactEmail,
      websiteUrl: null,
    },
    location: {
      name: entry.location.name,
      address,
      contactPhone: entry.location.contactPhone,
    },
    booking: {
      reference: null,
      customerName: entry.name,
      startTime: offer
        ? offer.startTime.toISOString()
        : calendarInstant(entry.earliestDate),
      endTime: offer
        ? offer.endTime.toISOString()
        : calendarInstant(entry.latestDate),
      totalPrice: offer?.totalPrice ?? null,
      note: entry.note,
      segments: segments.map((segment) => ({
        serviceName: serviceName.get(segment.serviceId) ?? "Usluga",
        workerName: workerName.get(segment.workerId) ?? "Djelatnik",
        startTime: segment.startTime,
        endTime: segment.endTime,
        price: segment.price,
      })),
    },
    waitlist: {
      window: {
        earliestDate: calendarInstant(entry.earliestDate),
        latestDate: calendarInstant(entry.latestDate),
        daysOfWeek: entry.daysOfWeek,
        earliestTime: entry.earliestTime,
        latestTime: entry.latestTime,
      },
      serviceNames: entry.serviceIds.map(
        (id) => serviceName.get(id) ?? "Usluga",
      ),
      workerName: entry.worker?.user.name ?? null,
      respondBy: offer?.expiresAt.toISOString() ?? null,
      exclusive: offer?.holdsSlot ?? false,
      closedReason: entry.closedReason,
      actionUrl: offerUrl ?? manageUrl,
      declineUrl: offerUrl ? `${offerUrl}&odgovor=ne` : null,
    },
    rebookUrl: origin
      ? `${origin}/book/${encodeURIComponent(slug)}/${encodeURIComponent(entry.location.slug)}`
      : null,
  };

  return {
    businessId: entry.businessId,
    locationId: entry.locationId,
    waitlistEntryId: entry.id,
    recipientEmail: entry.email,
    data,
    exclusive: offer?.holdsSlot ?? false,
    hasSlot: Boolean(offer),
  };
}
