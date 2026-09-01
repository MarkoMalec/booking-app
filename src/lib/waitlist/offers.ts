import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import { hashConfirmationToken } from "../public-booking/token.ts";
import {
  createPublicAppointment,
  WaitlistOfferUnavailableError,
} from "../public-booking/createAppointment.ts";
import {
  bookingAppearanceFromSettings,
  bookingAppearanceSelect,
} from "../public-booking/appearance.ts";
import {
  parseOfferSegments,
  waitlistTokenSchema,
  type PublicWaitlistEntryDto,
  type PublicWaitlistOfferDto,
} from "./contracts.ts";
import { calendarDateString, closeWaitlistEntry } from "./entries.ts";

/**
 * What a client can do with the two links they ever receive: claim the slot
 * they were offered, turn it down, or take themselves off the list.
 *
 * Both links are opaque tokens stored as hashes, exactly like booking
 * confirmation tokens, so a leaked database still hands nobody a live link.
 */

const offerSelect = {
  id: true,
  businessId: true,
  locationId: true,
  entryId: true,
  workerId: true,
  startTime: true,
  endTime: true,
  segments: true,
  totalPrice: true,
  status: true,
  holdsSlot: true,
  expiresAt: true,
  entry: {
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      note: true,
      status: true,
      serviceIds: true,
      workerId: true,
    },
  },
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
          ...bookingAppearanceSelect,
        },
      },
    },
  },
} as const;

async function findOfferByToken(rawToken: string) {
  const parsed = waitlistTokenSchema.safeParse(rawToken);
  if (!parsed.success) return null;
  return prisma.waitlistOffer.findUnique({
    where: { tokenHash: hashConfirmationToken(parsed.data) },
    select: offerSelect,
  });
}

export async function getPublicWaitlistOffer(
  rawToken: string,
  now = new Date(),
): Promise<PublicWaitlistOfferDto | null> {
  const offer = await findOfferByToken(rawToken);
  if (!offer?.business.settings) return null;

  const segments = parseOfferSegments(offer.segments);
  const [services, workers] = await Promise.all([
    prisma.service.findMany({
      where: {
        id: { in: [...new Set(segments.map((s) => s.serviceId))] },
        businessId: offer.businessId,
      },
      select: { id: true, name: true },
    }),
    prisma.worker.findMany({
      where: {
        id: { in: [...new Set(segments.map((s) => s.workerId))] },
        businessId: offer.businessId,
      },
      select: { id: true, user: { select: { name: true } } },
    }),
  ]);
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const workerName = new Map(
    workers.map((w) => [w.id, w.user.name ?? "Djelatnik"]),
  );

  return {
    version: "v1",
    business: {
      slug: offer.business.slug,
      name: offer.business.settings.businessName,
      timezone: offer.location.timezone,
      currency: offer.business.settings.currency,
      contactPhone: offer.location.contactPhone,
      location: {
        slug: offer.location.slug,
        name: offer.location.name,
        address:
          [offer.location.addressLine1, offer.location.city]
            .filter(Boolean)
            .join(", ") || null,
      },
      appearance: bookingAppearanceFromSettings(offer.business.settings),
    },
    offer: {
      status: offer.status,
      startTime: offer.startTime.toISOString(),
      endTime: offer.endTime.toISOString(),
      expiresAt: offer.expiresAt.toISOString(),
      claimable:
        offer.status === "PENDING" && offer.expiresAt.getTime() > now.getTime(),
      totalPrice: offer.totalPrice,
      segments: segments.map((segment) => ({
        serviceId: segment.serviceId,
        name: serviceName.get(segment.serviceId) ?? "Usluga",
        workerName: workerName.get(segment.workerId) ?? "Djelatnik",
        startTime: segment.startTime,
        endTime: segment.endTime,
        price: segment.price,
      })),
    },
    entry: { name: offer.entry.name, status: offer.entry.status },
  };
}

export type WaitlistClaimResult =
  | {
      ok: true;
      bookingId: string;
      confirmationToken: string;
      businessId: string;
      locationId: string;
      /** Calendar date of the claimed slot, in location time. */
      date: string;
    }
  | {
      ok: false;
      reason: "NOT_FOUND" | "EXPIRED" | "TAKEN" | "FAILED";
      message: string;
    };

/**
 * Turns the offer into a real booking.
 *
 * The race is settled inside `createPublicAppointment`: the offer is claimed in
 * the same transaction as the booking, behind the same per-employee advisory
 * lock every public booking takes, so whoever loses gets "TAKEN" and stays on
 * the list rather than a second booking on the same slot.
 */
export async function acceptWaitlistOffer(
  rawToken: string,
  now = new Date(),
): Promise<WaitlistClaimResult> {
  const offer = await findOfferByToken(rawToken);
  if (!offer) {
    return {
      ok: false,
      reason: "NOT_FOUND",
      message: "Poveznica nije ispravna.",
    };
  }
  if (offer.status === "ACCEPTED") {
    return {
      ok: false,
      reason: "TAKEN",
      message: "Ovaj termin je već potvrđen.",
    };
  }
  if (offer.status !== "PENDING") {
    return {
      ok: false,
      reason: offer.status === "SUPERSEDED" ? "TAKEN" : "EXPIRED",
      message:
        offer.status === "SUPERSEDED"
          ? "Termin je u međuvremenu rezervirao netko drugi. Ostajete na listi čekanja."
          : "Rok za potvrdu je istekao. Ostajete na listi čekanja.",
    };
  }
  if (offer.expiresAt.getTime() <= now.getTime()) {
    return {
      ok: false,
      reason: "EXPIRED",
      message: "Rok za potvrdu je istekao. Ostajete na listi čekanja.",
    };
  }

  const segments = parseOfferSegments(offer.segments);
  if (segments.length === 0) {
    return {
      ok: false,
      reason: "FAILED",
      message: "Podaci o terminu nisu ispravni. Javite se salonu.",
    };
  }

  try {
    const result = await createPublicAppointment({
      business: {
        id: offer.businessId,
        slug: offer.business.slug,
        locationId: offer.locationId,
      },
      data: {
        serviceIds: offer.entry.serviceIds,
        workerId: offer.entry.workerId ?? undefined,
        startTime: offer.startTime,
        segments: segments.map((segment) => ({
          serviceId: segment.serviceId,
          workerId: segment.workerId,
          startTime: new Date(segment.startTime),
          endTime: new Date(segment.endTime),
        })),
        name: offer.entry.name,
        phone: offer.entry.phone,
        email: offer.entry.email ?? "",
        description: offer.entry.note?.slice(0, 160) ?? "",
      },
      // Deterministic: a double-clicked claim link replays the same booking
      // instead of creating a second one.
      idempotencyKey: `waitlist-${offer.id}`,
      waitlist: { entryId: offer.entryId, offerId: offer.id },
    });
    return {
      ok: true,
      bookingId: result.bookingId,
      confirmationToken: result.confirmationToken,
      businessId: offer.businessId,
      locationId: offer.locationId,
      date: formatInTimeZone(
        offer.startTime,
        offer.location.timezone,
        "yyyy-MM-dd",
      ),
    };
  } catch (error) {
    if (error instanceof WaitlistOfferUnavailableError) {
      return {
        ok: false,
        reason: "TAKEN",
        message:
          "Termin je u međuvremenu rezervirao netko drugi. Ostajete na listi čekanja.",
      };
    }
    return {
      ok: false,
      reason: "TAKEN",
      message:
        "Termin više nije slobodan. Ostajete na listi čekanja i javit ćemo vam se za sljedeći.",
    };
  }
}

export type WaitlistDeclineResult =
  | { ok: true; locationId: string; businessId: string; date: string }
  | { ok: false; message: string };

/**
 * Turning a slot down. The entry goes straight back into the queue and the
 * caller re-runs the list for that day, so in SEQUENTIAL mode the next person
 * hears about it within seconds rather than at the end of the response window.
 */
export async function declineWaitlistOffer(
  rawToken: string,
  now = new Date(),
): Promise<WaitlistDeclineResult> {
  const offer = await findOfferByToken(rawToken);
  if (!offer) return { ok: false, message: "Poveznica nije ispravna." };
  if (offer.status !== "PENDING") {
    return { ok: false, message: "Ova ponuda više nije aktivna." };
  }

  const declined = await prisma.$transaction(async (transaction) => {
    const result = await transaction.waitlistOffer.updateMany({
      where: { id: offer.id, status: "PENDING" },
      data: { status: "DECLINED", holdsSlot: false, respondedAt: now },
    });
    if (result.count !== 1) return false;
    await transaction.waitlistEntry.updateMany({
      where: { id: offer.entryId, status: "OFFERED" },
      data: { status: "ACTIVE" },
    });
    return true;
  });
  if (!declined) return { ok: false, message: "Ova ponuda više nije aktivna." };

  return {
    ok: true,
    locationId: offer.locationId,
    businessId: offer.businessId,
    date: formatInTimeZone(
      offer.startTime,
      offer.location.timezone,
      "yyyy-MM-dd",
    ),
  };
}

/* ------------------------------------------------------------------ *
 * The entry's own self-service link
 * ------------------------------------------------------------------ */

export async function getPublicWaitlistEntry(
  rawToken: string,
): Promise<PublicWaitlistEntryDto | null> {
  const parsed = waitlistTokenSchema.safeParse(rawToken);
  if (!parsed.success) return null;
  const entry = await prisma.waitlistEntry.findUnique({
    where: { manageTokenHash: hashConfirmationToken(parsed.data) },
    select: {
      businessId: true,
      status: true,
      name: true,
      serviceIds: true,
      earliestDate: true,
      latestDate: true,
      daysOfWeek: true,
      earliestTime: true,
      latestTime: true,
      note: true,
      createdAt: true,
      closedReason: true,
      worker: { select: { user: { select: { name: true } } } },
      location: { select: { slug: true, name: true, timezone: true } },
      business: {
        select: {
          slug: true,
          settings: {
            select: { businessName: true, ...bookingAppearanceSelect },
          },
        },
      },
    },
  });
  if (!entry?.business.settings) return null;

  const services = await prisma.service.findMany({
    where: { id: { in: entry.serviceIds }, businessId: entry.businessId },
    select: { id: true, name: true },
  });
  const serviceName = new Map(services.map((s) => [s.id, s.name]));

  return {
    version: "v1",
    business: {
      slug: entry.business.slug,
      name: entry.business.settings.businessName,
      timezone: entry.location.timezone,
      location: { slug: entry.location.slug, name: entry.location.name },
      appearance: bookingAppearanceFromSettings(entry.business.settings),
    },
    entry: {
      status: entry.status,
      name: entry.name,
      services: entry.serviceIds.map((id) => serviceName.get(id) ?? "Usluga"),
      workerName: entry.worker?.user.name ?? null,
      earliestDate: calendarDateString(entry.earliestDate),
      latestDate: calendarDateString(entry.latestDate),
      daysOfWeek: entry.daysOfWeek,
      earliestTime: entry.earliestTime,
      latestTime: entry.latestTime,
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
      closedReason: entry.closedReason,
    },
  };
}

/** The unsubscribe half of the "you are on the list" e-mail. */
export async function cancelWaitlistEntryByToken(
  rawToken: string,
): Promise<boolean> {
  const parsed = waitlistTokenSchema.safeParse(rawToken);
  if (!parsed.success) return false;
  const entry = await prisma.waitlistEntry.findUnique({
    where: { manageTokenHash: hashConfirmationToken(parsed.data) },
    select: { id: true },
  });
  if (!entry) return false;
  return closeWaitlistEntry({
    entryId: entry.id,
    status: "CANCELLED",
    reason: "Klijent je otkazao prijavu.",
  });
}
