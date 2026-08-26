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
      select: { id: true, idempotencyFingerprint: true },
    });
    if (existing) {
      if (existing.idempotencyFingerprint !== fingerprint) {
        throw new IdempotencyConflictError(
          "The idempotency key was already used for another request.",
        );
      }
      const confirmationToken = await issueConfirmationToken(transaction, {
        bookingId: existing.id,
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
        status: AppointmentStatus.PENDING,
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
              status: AppointmentStatus.PENDING,
              clientId: client?.id,
              bookingSequence,
            }),
          ),
        },
      },
      select: { id: true },
    });
    const confirmationToken = await issueConfirmationToken(transaction, {
      bookingId: booking.id,
    });
    return {
      bookingId: booking.id,
      confirmationToken,
      replayed: false,
    };
  });
}

export { ClientIdentityConflictError, SchedulingError };
