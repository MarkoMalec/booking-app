import { Prisma } from "@prisma/client";
import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { modifyAppointmentSchema } from "~/lib/scheduling/contracts";
import {
  resolveRequestedSlot,
  SchedulingError,
} from "~/lib/scheduling/slotGenerator";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import {
  canManageAppointment,
  canOverrideAppointmentConflicts,
} from "~/lib/authorization/check";
import { broadcastAppointmentChange } from "~/lib/realtime/appointments";
import { refillFromWaitlist } from "~/lib/waitlist/triggers";
import {
  BLOCKING_APPOINTMENT_STATUSES,
  enableAppointmentOverlapOverride,
  findAppointmentConflicts,
  recordAppointmentOverlapOverride,
} from "~/lib/scheduling/appointmentOverlapOverride";

function isOverlapError(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2004") ||
    (error instanceof Error &&
      (error.message.includes("23P01") ||
        error.message.includes("overlaps a blocking")))
  );
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;
  const businessId = context.business.id;

  try {
    const parsed = modifyAppointmentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid appointment update.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.appointment.findFirst({
        where: { id: parsed.data.id, businessId },
        select: {
          workerId: true,
          serviceId: true,
          startTime: true,
          endTime: true,
          unattendedStartsAt: true,
          unattendedEndsAt: true,
          price: true,
          status: true,
          locationId: true,
          bookingId: true,
          booking: {
            select: {
              appointments: {
                select: { id: true, workerId: true, locationId: true },
              },
            },
          },
        },
      });
      if (!existing) return null;
      if (
        existing.booking?.appointments.some(
          (appointment) =>
            !canManageAppointment(context.actor, {
              businessId,
              locationId: appointment.locationId,
              workerId: appointment.workerId,
            }),
        )
      ) {
        return "FORBIDDEN" as const;
      }
      if (
        !canManageAppointment(context.actor, {
          businessId,
          locationId: existing.locationId,
          workerId: existing.workerId,
        })
      ) {
        return "FORBIDDEN" as const;
      }
      const targetLocationId = parsed.data.locationId ?? existing.locationId;
      if (
        !canManageAppointment(context.actor, {
          businessId,
          locationId: targetLocationId,
          workerId: parsed.data.workerId,
        })
      ) {
        return "FORBIDDEN" as const;
      }
      if (
        parsed.data.allowOverlap &&
        !canOverrideAppointmentConflicts(context.actor, {
          businessId,
          locationId: targetLocationId,
          workerId: parsed.data.workerId,
        })
      ) {
        return "OVERLAP_FORBIDDEN" as const;
      }

      const workerIds = [
        ...new Set([existing.workerId, parsed.data.workerId]),
      ].sort((left, right) => left - right);
      for (const workerId of workerIds) {
        await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
      }
      if (parsed.data.allowOverlap) {
        await enableAppointmentOverlapOverride(transaction);
      }

      const scheduleChanged =
        existing.locationId !== targetLocationId ||
        existing.workerId !== parsed.data.workerId ||
        existing.serviceId !== parsed.data.serviceId ||
        existing.startTime.getTime() !== parsed.data.startTime.getTime() ||
        (parsed.data.endTime !== undefined &&
          existing.endTime.getTime() !== parsed.data.endTime.getTime());
      const targetStatus = parsed.data.status ?? existing.status;
      const statusChanged = targetStatus !== existing.status;
      if (
        existing.booking &&
        existing.booking.appointments.length > 1 &&
        (scheduleChanged || (parsed.data.allowOverlap && statusChanged))
      ) {
        return "GROUP_SCHEDULE" as const;
      }
      const resolved = scheduleChanged
        ? await resolveRequestedSlot({
            businessId,
            locationId: targetLocationId,
            workerId: parsed.data.workerId,
            serviceId: parsed.data.serviceId,
            startTime: parsed.data.startTime,
            endTime: parsed.data.endTime,
            excludeAppointmentId: parsed.data.id,
            ignoreBookingWindow: true,
            allowAppointmentOverlap: parsed.data.allowOverlap,
            // Only when the visit is keeping the service it already had: a
            // retired service can be moved around, never switched onto.
            allowArchivedService: existing.serviceId === parsed.data.serviceId,
            database: transaction,
          })
        : {
            startTime: existing.startTime.toISOString(),
            endTime: existing.endTime.toISOString(),
            price: existing.price,
            unattendedStartsAt:
              existing.unattendedStartsAt?.toISOString() ?? null,
            unattendedEndsAt: existing.unattendedEndsAt?.toISOString() ?? null,
          };
      const conflictRelevantChange = scheduleChanged || statusChanged;
      const conflicts =
        parsed.data.allowOverlap &&
        conflictRelevantChange &&
        BLOCKING_APPOINTMENT_STATUSES.includes(targetStatus)
          ? await findAppointmentConflicts(transaction, {
              businessId,
              workerId: parsed.data.workerId,
              startTime: new Date(resolved.startTime),
              endTime: new Date(resolved.endTime),
              unattendedStartsAt: resolved.unattendedStartsAt
                ? new Date(resolved.unattendedStartsAt)
                : null,
              unattendedEndsAt: resolved.unattendedEndsAt
                ? new Date(resolved.unattendedEndsAt)
                : null,
              excludeAppointmentId: parsed.data.id,
            })
          : [];
      const clientAssignmentProvided = Object.prototype.hasOwnProperty.call(
        parsed.data,
        "clientId",
      );
      const requestedClientId = parsed.data.clientId;
      const selectedClient = requestedClientId
        ? await transaction.client.findFirst({
            where: {
              id: requestedClientId,
              businessId,
              deletedAt: null,
            },
          })
        : null;
      if (requestedClientId && !selectedClient) {
        return "CLIENT_NOT_FOUND" as const;
      }
      const sharedData = {
        name: selectedClient?.name ?? parsed.data.name,
        description:
          parsed.data.description.length > 0 ? parsed.data.description : null,
        phone: selectedClient?.phone ?? parsed.data.phone,
        ...(clientAssignmentProvided
          ? { clientId: requestedClientId ?? null }
          : {}),
        ...(parsed.data.email !== undefined
          ? {
              email:
                selectedClient?.email ??
                (parsed.data.email.length > 0 ? parsed.data.email : null),
            }
          : {}),
        ...(statusChanged ? { status: targetStatus } : {}),
      };
      if (existing.bookingId && existing.booking?.appointments.length) {
        await transaction.booking.update({
          where: { id: existing.bookingId },
          data: {
            name: sharedData.name,
            description: sharedData.description,
            phone: sharedData.phone,
            ...(sharedData.email !== undefined
              ? { email: sharedData.email }
              : {}),
            ...(clientAssignmentProvided
              ? { clientId: requestedClientId ?? null }
              : {}),
            ...(statusChanged ? { status: targetStatus } : {}),
            ...(scheduleChanged && existing.booking.appointments.length === 1
              ? {
                  startTime: resolved.startTime,
                  endTime: resolved.endTime,
                  totalPrice: resolved.price,
                }
              : {}),
          },
        });
        await transaction.appointment.updateMany({
          where: { bookingId: existing.bookingId },
          data: sharedData,
        });
      }
      const appointment = await transaction.appointment.update({
        where: { id: parsed.data.id },
        data: {
          ...(scheduleChanged
            ? {
                workerId: parsed.data.workerId,
                locationId: targetLocationId,
                serviceId: parsed.data.serviceId,
                startTime: resolved.startTime,
                endTime: resolved.endTime,
                price: resolved.price,
                // Re-resolved against the new start, service and duration, so a
                // resize that leaves the worker no time to come back simply
                // drops the window and the appointment blocks in full again.
                unattendedStartsAt: resolved.unattendedStartsAt,
                unattendedEndsAt: resolved.unattendedEndsAt,
              }
            : {}),
          ...sharedData,
        },
      });
      if (parsed.data.allowOverlap && conflictRelevantChange) {
        await recordAppointmentOverlapOverride(transaction, {
          businessId,
          locationId: targetLocationId,
          appointmentId: appointment.id,
          performedByMembershipId: context.actor.membershipId,
          conflictingAppointmentIds: conflicts.map((conflict) => conflict.id),
          reason:
            parsed.data.overlapReason ?? "Manual scheduler overlap override",
          previousWorkerId: existing.workerId,
          previousStartTime: existing.startTime,
          previousEndTime: existing.endTime,
          requestedWorkerId: parsed.data.workerId,
          requestedStartTime: new Date(resolved.startTime),
          requestedEndTime: new Date(resolved.endTime),
        });
      }
      return {
        appointment,
        locationIds: [...new Set([existing.locationId, targetLocationId])],
        // Moving an appointment, or taking it out of a blocking status,
        // frees its old window exactly like cancelling it does — so the
        // waiting list gets the same chance at it either way.
        freed:
          scheduleChanged ||
          (BLOCKING_APPOINTMENT_STATUSES.includes(existing.status) &&
            !BLOCKING_APPOINTMENT_STATUSES.includes(targetStatus))
            ? [
                {
                  locationId: existing.locationId,
                  startTime: existing.startTime,
                  endTime: existing.endTime,
                },
              ]
            : [],
      };
    });
    if (result === "FORBIDDEN") {
      return NextResponse.json(
        { error: "You cannot modify this appointment." },
        { status: 403 },
      );
    }
    if (result === "GROUP_SCHEDULE") {
      return NextResponse.json(
        {
          error:
            "Grouped bookings cannot be moved one segment at a time. Cancel and rebook the complete visit.",
        },
        { status: 409 },
      );
    }
    if (result === "OVERLAP_FORBIDDEN") {
      return NextResponse.json(
        { error: "You cannot override appointment conflicts." },
        { status: 403 },
      );
    }
    if (result === "CLIENT_NOT_FOUND") {
      return NextResponse.json(
        { error: "Odabrani klijent više ne postoji." },
        { status: 404 },
      );
    }
    if (!result)
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    after(() =>
      Promise.all([
        broadcastAppointmentChange(result.locationIds, {
          action: "updated",
          appointmentId: result.appointment.id,
          appointment: result.appointment,
          clientMutationId: parsed.data.clientMutationId,
          sourceClientId: parsed.data.sourceClientId,
        }),
        refillFromWaitlist({ businessId, freed: result.freed }),
      ]),
    );
    return NextResponse.json(result.appointment);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Malformed JSON body." },
        { status: 400 },
      );
    }
    if (
      isOverlapError(error) ||
      (error instanceof SchedulingError && error.code === "NOT_AVAILABLE")
    ) {
      return NextResponse.json(
        {
          error:
            "Odabrano vrijeme nije dostupno. Ako ste skratili termin koji ima mjesto za međutermin, najprije premjestite međutermin iz njega; inače provjerite razmak početaka u postavkama usluge.",
        },
        { status: 409 },
      );
    }
    if (error instanceof SchedulingError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Promjena termina nije uspjela." },
      { status: 500 },
    );
  }
}
