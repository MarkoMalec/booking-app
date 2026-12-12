import { AppointmentStatus, Prisma } from "@prisma/client";
import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { createAdminAppointmentSchema } from "~/lib/scheduling/contracts";
import {
  resolveRequestedSlot,
  SchedulingError,
} from "~/lib/scheduling/slotGenerator";
import {
  ClientIdentityConflictError,
  upsertClientFromContact,
  visitContact,
} from "~/lib/clients/clientIdentity";
import {
  planLimitBlock,
  subscriptionWriteBlock,
} from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import {
  canManageAppointment,
  canOverrideAppointmentConflicts,
} from "~/lib/authorization/check";
import {
  reportNotification,
  sendBookingConfirmedNotification,
} from "~/lib/email/notifications";
import { broadcastAppointmentChange } from "~/lib/realtime/appointments";
import {
  enableAppointmentOverlapOverride,
  findAppointmentConflicts,
  recordAppointmentOverlapOverride,
} from "~/lib/scheduling/appointmentOverlapOverride";

class ClientNotFoundError extends Error {}

function isOverlapError(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2004") ||
    (error instanceof Error &&
      (error.message.includes("23P01") ||
        error.message.includes("overlaps a blocking")))
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const context = await getDashboardApiContext();
    if (!context) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    const subscriptionBlock = await subscriptionWriteBlock(context);
    if (subscriptionBlock) return subscriptionBlock;

    const limited = await planLimitBlock(context.business.id, "appointments");
    if (limited) return limited;
    const parsed = createAdminAppointmentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid appointment request.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const locationId = parsed.data.locationId ?? context.activeLocation?.id;
    if (!locationId) {
      return NextResponse.json(
        { error: "Select a location before creating an appointment." },
        { status: 400 },
      );
    }
    if (
      !canManageAppointment(context.actor, {
        businessId: context.business.id,
        locationId,
        workerId: parsed.data.workerId,
      })
    ) {
      return NextResponse.json(
        { error: "You cannot create appointments for this worker." },
        { status: 403 },
      );
    }
    if (
      parsed.data.allowOverlap &&
      !canOverrideAppointmentConflicts(context.actor, {
        businessId: context.business.id,
        locationId,
        workerId: parsed.data.workerId,
      })
    ) {
      return NextResponse.json(
        { error: "You cannot override appointment conflicts." },
        { status: 403 },
      );
    }

    const appointment = await prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${parsed.data.workerId}::integer)`;
      if (parsed.data.allowOverlap) {
        await enableAppointmentOverlapOverride(transaction);
      }
      const resolved = await resolveRequestedSlot({
        businessId: context.business.id,
        locationId,
        workerId: parsed.data.workerId,
        serviceId: parsed.data.serviceId,
        startTime: parsed.data.startTime,
        ignoreBookingWindow: true,
        allowAppointmentOverlap: parsed.data.allowOverlap,
        database: transaction,
      });
      const conflicts = parsed.data.allowOverlap
        ? await findAppointmentConflicts(transaction, {
            businessId: context.business.id,
            workerId: parsed.data.workerId,
            startTime: new Date(resolved.startTime),
            endTime: new Date(resolved.endTime),
            unattendedStartsAt: resolved.unattendedStartsAt
              ? new Date(resolved.unattendedStartsAt)
              : null,
            unattendedEndsAt: resolved.unattendedEndsAt
              ? new Date(resolved.unattendedEndsAt)
              : null,
          })
        : [];
      const requestedClientId =
        "clientId" in parsed.data && typeof parsed.data.clientId === "string"
          ? parsed.data.clientId
          : undefined;
      const selectedClient = requestedClientId
        ? await transaction.client.findFirst({
            where: {
              id: requestedClientId,
              businessId: context.business.id,
              deletedAt: null,
            },
          })
        : await upsertClientFromContact({
            database: transaction,
            businessId: context.business.id,
            name: parsed.data.name,
            phone: parsed.data.phone,
            email: parsed.data.email,
          });
      if (requestedClientId && !selectedClient) throw new ClientNotFoundError();
      // A picked profile books under its own details; a typed contact keeps
      // what was typed and only borrows the profile's to fill gaps.
      const contact = requestedClientId
        ? visitContact(selectedClient, parsed.data)
        : visitContact(parsed.data, selectedClient);

      const createdAppointment = await transaction.appointment.create({
        data: {
          startTime: resolved.startTime,
          endTime: resolved.endTime,
          unattendedStartsAt: resolved.unattendedStartsAt,
          unattendedEndsAt: resolved.unattendedEndsAt,
          name: contact.name,
          description:
            parsed.data.description.length > 0 ? parsed.data.description : null,
          workerId: parsed.data.workerId,
          phone: contact.phone,
          email: contact.email,
          serviceId: parsed.data.serviceId,
          price: resolved.price,
          // Booking something is the confirmation; there is no review step to
          // wait on, and staff should never have to click a visit into being
          // real. `PENDING` stays available as a manual "not settled yet" flag.
          status: AppointmentStatus.CONFIRMED,
          businessId: context.business.id,
          locationId,
          clientId: selectedClient?.id,
        },
        select: {
          id: true,
          startTime: true,
          endTime: true,
          unattendedStartsAt: true,
          unattendedEndsAt: true,
          name: true,
          description: true,
          workerId: true,
          phone: true,
          serviceId: true,
          price: true,
          status: true,
          dateCreated: true,
          updatedAt: true,
          userId: true,
          clientId: true,
          locationId: true,
          email: true,
          bookingId: true,
          bookingSequence: true,
        },
      });
      if (parsed.data.allowOverlap) {
        await recordAppointmentOverlapOverride(transaction, {
          businessId: context.business.id,
          locationId,
          appointmentId: createdAppointment.id,
          performedByMembershipId: context.actor.membershipId,
          conflictingAppointmentIds: conflicts.map((conflict) => conflict.id),
          reason:
            parsed.data.overlapReason ?? "Manual scheduler overlap override",
          requestedWorkerId: parsed.data.workerId,
          requestedStartTime: new Date(resolved.startTime),
          requestedEndTime: new Date(resolved.endTime),
        });
      }
      return createdAppointment;
    });

    after(() =>
      Promise.all([
        broadcastAppointmentChange([appointment.locationId], {
          action: "created",
          appointmentId: appointment.id,
          appointment,
          clientMutationId: parsed.data.clientMutationId,
          sourceClientId: parsed.data.sourceClientId,
        }),
        reportNotification(
          sendBookingConfirmedNotification({ appointmentId: appointment.id }),
        ),
      ]),
    );

    return NextResponse.json(appointment, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Malformed JSON body." },
        { status: 400 },
      );
    }
    if (error instanceof ClientNotFoundError) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }
    if (
      error instanceof ClientIdentityConflictError ||
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002")
    ) {
      return NextResponse.json(
        { error: "A client with this phone or email already exists." },
        { status: 409 },
      );
    }
    if (
      isOverlapError(error) ||
      (error instanceof SchedulingError && error.code === "NOT_AVAILABLE")
    ) {
      return NextResponse.json(
        { error: "The selected time is no longer available." },
        { status: 409 },
      );
    }
    if (error instanceof SchedulingError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to create appointment." },
      { status: 500 },
    );
  }
}
