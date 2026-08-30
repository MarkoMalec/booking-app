import { AppointmentStatus, Prisma } from "@prisma/client";
import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "~/lib/prisma";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { canManageAppointment } from "~/lib/authorization/check";
import {
  reportNotification,
  sendBookingCancelledNotification,
} from "~/lib/email/notifications";
import { broadcastAppointmentChange } from "~/lib/realtime/appointments";
import { refillFromWaitlist } from "~/lib/waitlist/triggers";

const requestSchema = z
  .object({
    id: z.string().cuid(),
    clientMutationId: z.string().trim().min(1).max(128).optional(),
    sourceClientId: z.string().trim().min(1).max(128).optional(),
    /** Staff opt-in, taken from the cancel confirmation dialog. */
    notifyClient: z.boolean().optional(),
    cancellationReason: z.string().trim().max(200).optional(),
  })
  .strict();

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON body." },
      { status: 400 },
    );
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid appointment ID." },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.appointment.findFirst({
      where: { id: parsed.data.id, businessId: context.business.id },
      select: {
        id: true,
        locationId: true,
        workerId: true,
        bookingId: true,
        startTime: true,
        endTime: true,
        booking: {
          select: {
            appointments: {
              select: {
                id: true,
                locationId: true,
                workerId: true,
                startTime: true,
                endTime: true,
              },
            },
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    }
    const groupedAppointments = existing.booking?.appointments ?? [existing];
    if (
      groupedAppointments.some(
        (appointment) =>
          !canManageAppointment(context.actor, {
            businessId: context.business.id,
            locationId: appointment.locationId,
            workerId: appointment.workerId,
          }),
      )
    ) {
      return NextResponse.json(
        { error: "You cannot cancel this appointment." },
        { status: 403 },
      );
    }
    const cancelledIds = groupedAppointments.map(
      (appointment) => appointment.id,
    );
    // The windows this cancellation just handed back to the schedule.
    const freed = groupedAppointments.map((appointment) => ({
      locationId: appointment.locationId,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
    }));
    await prisma.$transaction(async (transaction) => {
      await transaction.appointment.updateMany({
        where: { id: { in: cancelledIds }, businessId: context.business.id },
        data: { status: AppointmentStatus.CANCELLED_SALON },
      });
      if (existing.bookingId) {
        await transaction.booking.update({
          where: { id: existing.bookingId },
          data: { status: AppointmentStatus.CANCELLED_SALON },
        });
      }
    });
    // Offers are made in `after()`: staff must never wait on slot generation,
    // let alone on e-mail, to cancel an appointment.
    after(() =>
      Promise.all([
        refillFromWaitlist({ businessId: context.business.id, freed }),
        broadcastAppointmentChange(
          groupedAppointments.map((appointment) => appointment.locationId),
          {
            action: "deleted",
            appointmentId: existing.id,
            deletedAppointmentIds: cancelledIds,
            clientMutationId: parsed.data.clientMutationId,
            sourceClientId: parsed.data.sourceClientId,
          },
        ),
        parsed.data.notifyClient
          ? reportNotification(
              "booking cancelled",
              sendBookingCancelledNotification(
                existing.bookingId
                  ? { bookingId: existing.bookingId }
                  : { appointmentId: existing.id },
                { reason: parsed.data.cancellationReason },
              ),
            )
          : null,
      ]),
    );
    return NextResponse.json({
      id: existing.id,
      bookingId: existing.bookingId,
      status: AppointmentStatus.CANCELLED_SALON,
      cancelledAppointmentIds: cancelledIds,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { error: "Failed to cancel appointment." },
      { status: 500 },
    );
  }
}
