import { createHash } from "node:crypto";
import { AppointmentStatus, Prisma } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "~/lib/prisma";
import type { publicAppointmentRequestSchema } from "~/lib/public-booking/contracts";
import { issueConfirmationToken } from "~/lib/public-booking/confirmation";
import {
  ClientIdentityConflictError,
  upsertClientFromContact,
} from "~/lib/clients/clientIdentity";
import {
  resolveRequestedPublicItinerary,
  SchedulingError,
} from "~/lib/scheduling/slotGenerator";

type PublicAppointmentRequest = z.infer<typeof publicAppointmentRequestSchema>;

type PublicBusiness = {
  id: string;
  slug: string;
  locationId: string;
};

export class IdempotencyConflictError extends Error {}

/** The offer was answered, withdrawn or handed to somebody else meanwhile. */
export class WaitlistOfferUnavailableError extends Error {
  constructor() {
    super("The waiting-list offer is no longer open.");
    this.name = "WaitlistOfferUnavailableError";
  }
}

function requestFingerprint(
  business: PublicBusiness,
  data: PublicAppointmentRequest,
) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        businessId: business.id,
        locationId: business.locationId,
        workerId: data.workerId ?? null,
        serviceIds: data.serviceIds,
        startTime: data.startTime.toISOString(),
        segments: data.segments.map((segment) => ({
          serviceId: segment.serviceId,
          workerId: segment.workerId,
          startTime: segment.startTime.toISOString(),
          endTime: segment.endTime.toISOString(),
        })),
        name: data.name,
        phone: data.phone,
        email: data.email ?? "",
        description: data.description,
      }),
    )
    .digest("hex");
}

export function isPublicBookingOverlapError(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2004") ||
    (error instanceof Error &&
      (error.message.includes("23P01") ||
        error.message.includes("overlaps a blocking")))
  );
}

export async function createPublicAppointment(input: {
  business: PublicBusiness;
  data: PublicAppointmentRequest;
  idempotencyKey: string;
  /**
   * Set when the booking comes off the waiting list.
   *
   * With `offerId`, the offer is claimed inside the same transaction as the
   * booking, so two clients racing for one freed slot can never both end up
   * holding it: the loser's claim rolls back with the booking that lost the
   * advisory lock. Without one, staff booked the slot for the client by hand
   * and there is no race to settle -- only the entry to close.
   */
  waitlist?: { entryId: string; offerId?: string };
}) {
  const fingerprint = requestFingerprint(input.business, input.data);

  return prisma.$transaction(async (transaction) => {
    const workerIds = [
      ...new Set(input.data.segments.map((segment) => segment.workerId)),
    ].sort((left, right) => left - right);
    for (const workerId of workerIds) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    }

    const existing = await transaction.booking.findUnique({
      where: {
        businessId_idempotencyKey: {
          businessId: input.business.id,
          idempotencyKey: input.idempotencyKey,
        },
      },
      select: { id: true, idempotencyFingerprint: true, endTime: true },
    });
    if (existing) {
      if (existing.idempotencyFingerprint !== fingerprint) {
        throw new IdempotencyConflictError(
          "The idempotency key was already used for another request.",
        );
      }
      const confirmationToken = await issueConfirmationToken(transaction, {
        bookingId: existing.id,
        endTime: existing.endTime,
      });
      return { bookingId: existing.id, confirmationToken, replayed: true };
    }

    const resolved = await resolveRequestedPublicItinerary({
      businessId: input.business.id,
      locationId: input.business.locationId,
      serviceIds: input.data.serviceIds,
      startTime: input.data.startTime,
      requestedSegments: input.data.segments,
      workerId: input.data.workerId,
      database: transaction,
      excludeWaitlistOfferId: input.waitlist?.offerId,
    });
    const client = await upsertClientFromContact({
      database: transaction,
      businessId: input.business.id,
      name: input.data.name,
      phone: input.data.phone,
      email: input.data.email,
    });
    const booking = await transaction.booking.create({
      data: {
        startTime: resolved.startTime,
        endTime: resolved.endTime,
        name: client?.name ?? input.data.name,
        description: input.data.description.length
          ? input.data.description
          : null,
        bookedWithAnyWorker: input.data.workerId === undefined,
        phone: client?.phone ?? input.data.phone,
        email:
          client?.email ?? (input.data.email?.length ? input.data.email : null),
        totalPrice: resolved.totalPrice,
        status: AppointmentStatus.CONFIRMED,
        businessId: input.business.id,
        locationId: input.business.locationId,
        clientId: client?.id,
        idempotencyKey: input.idempotencyKey,
        idempotencyFingerprint: fingerprint,
        appointments: {
          create: resolved.segments.map(
            (
              segment,
              bookingSequence,
            ): Prisma.AppointmentUncheckedCreateWithoutBookingInput => ({
              startTime: segment.startTime,
              endTime: segment.endTime,
              unattendedStartsAt: segment.unattendedStartsAt,
              unattendedEndsAt: segment.unattendedEndsAt,
              name: client?.name ?? input.data.name,
              description: input.data.description.length
                ? input.data.description
                : null,
              workerId: segment.workerId,
              bookedWithAnyWorker: input.data.workerId === undefined,
              phone: client?.phone ?? input.data.phone,
              email:
                client?.email ??
                (input.data.email?.length ? input.data.email : null),
              serviceId: segment.serviceId,
              price: segment.price,
              status: AppointmentStatus.CONFIRMED,
              clientId: client?.id,
              bookingSequence,
            }),
          ),
        },
      },
      select: { id: true },
    });
    if (input.waitlist) {
      await closeWaitlistEntryOnBooking(transaction, {
        waitlist: input.waitlist,
        bookingId: booking.id,
        workerIds,
        startTime: resolved.startTime,
        endTime: resolved.endTime,
      });
    }
    const confirmationToken = await issueConfirmationToken(transaction, {
      bookingId: booking.id,
      endTime: new Date(resolved.endTime),
    });
    return { bookingId: booking.id, confirmationToken, replayed: false };
  });
}

/**
 * Closes the waiting-list entry the booking came from and retires every other
 * pending offer that pointed at the same window.
 *
 * Those entries go back into the queue rather than being closed: losing a race
 * is not the end of waiting. Nothing is e-mailed to them either — the claim
 * page explains that the slot went to somebody else, and four "you lost"
 * e-mails per freed slot is how a waiting list gets switched off.
 */
async function closeWaitlistEntryOnBooking(
  transaction: Prisma.TransactionClient,
  input: {
    waitlist: { entryId: string; offerId?: string };
    bookingId: string;
    workerIds: number[];
    startTime: string;
    endTime: string;
  },
) {
  const now = new Date();
  const { entryId, offerId } = input.waitlist;
  if (offerId) {
    const claimed = await transaction.waitlistOffer.updateMany({
      where: { id: offerId, status: "PENDING" },
      data: {
        status: "ACCEPTED",
        holdsSlot: false,
        respondedAt: now,
        bookingId: input.bookingId,
      },
    });
    if (claimed.count !== 1) throw new WaitlistOfferUnavailableError();
  }

  const closed = await transaction.waitlistEntry.updateMany({
    where: { id: entryId, status: { in: ["ACTIVE", "OFFERED"] } },
    data: {
      status: "BOOKED",
      bookingId: input.bookingId,
      closedAt: now,
      closedReason: "Termin je rezerviran s liste čekanja.",
    },
  });
  if (closed.count !== 1) throw new WaitlistOfferUnavailableError();

  // Whatever else this client was still deciding on is moot now that they are
  // booked.
  await transaction.waitlistOffer.updateMany({
    where: {
      entryId,
      status: "PENDING",
      ...(offerId ? { id: { not: offerId } } : {}),
    },
    data: { status: "EXPIRED", holdsSlot: false, respondedAt: now },
  });

  const superseded = await transaction.waitlistOffer.findMany({
    where: {
      entryId: { not: entryId },
      status: "PENDING",
      workerId: { in: input.workerIds },
      startTime: { lt: new Date(input.endTime) },
      endTime: { gt: new Date(input.startTime) },
    },
    select: { id: true, entryId: true },
  });
  if (superseded.length === 0) return;
  await transaction.waitlistOffer.updateMany({
    where: { id: { in: superseded.map((offer) => offer.id) } },
    data: { status: "SUPERSEDED", holdsSlot: false, respondedAt: now },
  });
  await transaction.waitlistEntry.updateMany({
    where: {
      id: { in: [...new Set(superseded.map((offer) => offer.entryId))] },
      status: "OFFERED",
    },
    data: { status: "ACTIVE" },
  });
}

export { ClientIdentityConflictError, SchedulingError };
