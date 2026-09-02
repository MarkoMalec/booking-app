import "server-only";

import { AppointmentStatus, type Prisma } from "@prisma/client";

import { occupancyOverlaps } from "./unattendedWindow.ts";

export const BLOCKING_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_PROGRESS,
];

export async function enableAppointmentOverlapOverride(
  transaction: Prisma.TransactionClient,
) {
  await transaction.$queryRaw`SELECT set_config('app.allow_appointment_overlap', 'on', true)`;
}

/**
 * Appointments the worker genuinely cannot be in two places for. A visit booked
 * into another service's "mjesto za međutermin" shares its range on purpose, so
 * the range query only narrows the candidates and occupancy decides.
 */
export async function findAppointmentConflicts(
  transaction: Prisma.TransactionClient,
  input: {
    businessId: string;
    workerId: number;
    startTime: Date;
    endTime: Date;
    unattendedStartsAt?: Date | null;
    unattendedEndsAt?: Date | null;
    excludeAppointmentId?: string;
  },
) {
  const candidates = await transaction.appointment.findMany({
    where: {
      businessId: input.businessId,
      workerId: input.workerId,
      status: { in: BLOCKING_APPOINTMENT_STATUSES },
      startTime: { lt: input.endTime },
      endTime: { gt: input.startTime },
      ...(input.excludeAppointmentId
        ? { id: { not: input.excludeAppointmentId } }
        : {}),
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      unattendedStartsAt: true,
      unattendedEndsAt: true,
    },
    orderBy: [{ startTime: "asc" }, { id: "asc" }],
  });

  return candidates
    .filter((candidate) => occupancyOverlaps(candidate, input))
    .map((candidate) => ({ id: candidate.id }));
}

export async function recordAppointmentOverlapOverride(
  transaction: Prisma.TransactionClient,
  input: {
    businessId: string;
    locationId: string;
    appointmentId: string;
    performedByMembershipId: string | null;
    conflictingAppointmentIds: string[];
    reason: string;
    previousWorkerId?: number;
    previousStartTime?: Date;
    previousEndTime?: Date;
    requestedWorkerId: number;
    requestedStartTime: Date;
    requestedEndTime: Date;
  },
) {
  if (input.conflictingAppointmentIds.length === 0) return null;

  return transaction.appointmentOverlapOverride.create({
    data: {
      businessId: input.businessId,
      locationId: input.locationId,
      appointmentId: input.appointmentId,
      performedByMembershipId: input.performedByMembershipId,
      conflictingAppointmentIds: input.conflictingAppointmentIds,
      reason: input.reason,
      previousWorkerId: input.previousWorkerId,
      previousStartTime: input.previousStartTime,
      previousEndTime: input.previousEndTime,
      requestedWorkerId: input.requestedWorkerId,
      requestedStartTime: input.requestedStartTime,
      requestedEndTime: input.requestedEndTime,
    },
  });
}
