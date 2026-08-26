import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { modifyAppointmentSchema } from "~/lib/scheduling/contracts";
import {
  resolveRequestedSlot,
  SchedulingError,
} from "~/lib/scheduling/slotGenerator";
import { getDashboardApiContext } from "~/lib/location/context";
import { canManageAppointment } from "~/lib/authorization/check";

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
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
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

    const appointment = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.appointment.findFirst({
        where: { id: parsed.data.id, businessId },
        select: {
          workerId: true,
          serviceId: true,
          startTime: true,
          endTime: true,
          price: true,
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

      const workerIds = [
        ...new Set([existing.workerId, parsed.data.workerId]),
      ].sort((left, right) => left - right);
      for (const workerId of workerIds) {
        await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
      }

      const scheduleChanged =
        existing.workerId !== parsed.data.workerId ||
        existing.serviceId !== parsed.data.serviceId ||
        existing.startTime.getTime() !== parsed.data.startTime.getTime();
      if (
        scheduleChanged &&
        existing.booking &&
        existing.booking.appointments.length > 1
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
            excludeAppointmentId: parsed.data.id,
            ignoreBookingWindow: true,
            database: transaction,
          })
        : {
            startTime: existing.startTime.toISOString(),
            endTime: existing.endTime.toISOString(),
            price: existing.price,
          };
      const selectedClient = parsed.data.clientId
        ? await transaction.client.findFirst({
            where: {
              id: parsed.data.clientId,
              businessId,
              deletedAt: null,
            },
          })
        : null;
      if (parsed.data.clientId && !selectedClient) return null;
      const sharedData = {
        name: selectedClient?.name ?? parsed.data.name,
        description:
          parsed.data.description.length > 0 ? parsed.data.description : null,
        phone: selectedClient?.phone ?? parsed.data.phone,
        ...(parsed.data.clientId ? { clientId: parsed.data.clientId } : {}),
        ...(parsed.data.email !== undefined
          ? {
              email:
                selectedClient?.email ??
                (parsed.data.email.length > 0 ? parsed.data.email : null),
            }
          : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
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
            ...(parsed.data.clientId ? { clientId: parsed.data.clientId } : {}),
            ...(parsed.data.status ? { status: parsed.data.status } : {}),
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
      return transaction.appointment.update({
        where: { id: parsed.data.id },
        data: {
          workerId: parsed.data.workerId,
          locationId: targetLocationId,
          serviceId: parsed.data.serviceId,
          startTime: resolved.startTime,
          endTime: resolved.endTime,
          ...sharedData,
          price: resolved.price,
        },
      });
    });
    if (appointment === "FORBIDDEN") {
      return NextResponse.json(
        { error: "You cannot modify this appointment." },
        { status: 403 },
      );
    }
    if (appointment === "GROUP_SCHEDULE") {
      return NextResponse.json(
        {
          error:
            "Grouped bookings cannot be moved one segment at a time. Cancel and rebook the complete visit.",
        },
        { status: 409 },
      );
    }
    if (!appointment)
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    return NextResponse.json(appointment);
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
        { error: "The selected time conflicts with the employee schedule." },
        { status: 409 },
      );
    }
    if (error instanceof SchedulingError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to update appointment." },
      { status: 500 },
    );
  }
}
