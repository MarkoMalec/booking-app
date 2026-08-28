import "server-only";

import { AppointmentStatus, type Prisma } from "@prisma/client";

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

export async function findAppointmentConflicts(
  transaction: Prisma.TransactionClient,
  input: {
    businessId: string;
    workerId: number;
    startTime: Date;
    endTime: Date;
    excludeAppointmentId?: string;
  },
) {
  return transaction.appointment.findMany({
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
    select: { id: true },
    orderBy: [{ startTime: "asc" }, { id: "asc" }],
  });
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
