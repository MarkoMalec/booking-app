/**
 * Letting a client call off their own visit.
 *
 * Until now `CANCELLED_CLIENT` was a label staff picked after the phone rang.
 * That is the one lifecycle event the salon genuinely cannot know by itself, so
 * it is also the one worth automating: the client already holds a link to their
 * booking, and the chair is more useful back in the pool than held by someone
 * who is not coming.
 *
 * Two rules guard it. A location may switch self-cancellation off entirely, and
 * a cutoff stops it once the visit is too close to refill -- past that the page
 * asks the client to phone instead, which is a worse experience for exactly the
 * people who deserve one.
 *
 * Cancelling here does the same three things staff cancelling does: the status
 * moves, the freed window goes back to the waiting list, and the calendar is
 * told so the board updates without a refresh.
 */
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "../prisma.ts";
import { confirmationTokenSchema } from "./contracts.ts";
import { hashConfirmationToken } from "./token.ts";

export type CancellationBlockReason =
  /** The location does not offer self-cancellation. */
  | "DISABLED"
  /** Inside the cutoff: too close to the start to give the slot away. */
  | "TOO_LATE"
  /** The visit has started or is over; there is nothing left to call off. */
  | "PASSED"
  /** Already cancelled, by either side. */
  | "ALREADY_CANCELLED";

export type CancellationAvailability = {
  allowed: boolean;
  reason: CancellationBlockReason | null;
  /** Last instant the client could have cancelled, ISO. */
  deadline: string | null;
  cutoffMinutes: number;
};

type CancellablePolicy = {
  clientCancellationEnabled: boolean;
  clientCancellationCutoffMinutes: number;
};

/**
 * Whether this visit can still be called off, and if not, which sentence the
 * page should show. Shared by the read path and the write path so the button
 * and the endpoint can never disagree about the answer.
 */
export function resolveCancellationAvailability(input: {
  status: string;
  startTime: Date;
  policy: CancellablePolicy | null;
  now?: Date;
}): CancellationAvailability {
  const cutoffMinutes = input.policy?.clientCancellationCutoffMinutes ?? 0;
  const enabled = input.policy?.clientCancellationEnabled ?? false;
  const deadline = new Date(
    input.startTime.getTime() - cutoffMinutes * 60_000,
  ).toISOString();
  const now = input.now ?? new Date();
  const block = (
    reason: CancellationBlockReason,
  ): CancellationAvailability => ({
    allowed: false,
    reason,
    deadline: enabled ? deadline : null,
    cutoffMinutes,
  });

  if (input.status.startsWith("CANCELLED_")) return block("ALREADY_CANCELLED");
  if (!enabled) return block("DISABLED");
  if (input.startTime <= now) return block("PASSED");
  if (new Date(deadline) <= now) return block("TOO_LATE");
  return { allowed: true, reason: null, deadline, cutoffMinutes };
}

type CancelTarget = {
  locationId: string;
  businessId: string;
  bookingId: string | null;
  appointmentIds: string[];
  windows: { locationId: string; startTime: Date; endTime: Date }[];
  availability: CancellationAvailability;
};

/**
 * Resolves a confirmation token to the visit behind it, together with whether
 * it may still be cancelled. Returns `null` for a token that is unknown,
 * expired, or points at nothing.
 */
export async function findCancellableBooking(
  rawToken: string,
  now = new Date(),
): Promise<CancelTarget | null> {
  const parsed = confirmationTokenSchema.safeParse(rawToken);
  if (!parsed.success) return null;

  const appointmentShape = {
    id: true,
    status: true,
    startTime: true,
    endTime: true,
    locationId: true,
    businessId: true,
  } as const;
  const record = await prisma.bookingConfirmationToken.findFirst({
    where: {
      tokenHash: hashConfirmationToken(parsed.data),
      expiresAt: { gt: now },
    },
    select: {
      booking: {
        select: {
          id: true,
          status: true,
          startTime: true,
          locationId: true,
          businessId: true,
          appointments: { select: appointmentShape },
        },
      },
      appointment: { select: appointmentShape },
    },
  });

  const source = record?.booking
    ? {
        bookingId: record.booking.id,
        status: record.booking.status as string,
        startTime: record.booking.startTime,
        locationId: record.booking.locationId,
        businessId: record.booking.businessId,
        appointments: record.booking.appointments,
      }
    : record?.appointment
      ? {
          bookingId: null,
          status: record.appointment.status as string,
          startTime: record.appointment.startTime,
          locationId: record.appointment.locationId,
          businessId: record.appointment.businessId,
          appointments: [record.appointment],
        }
      : null;
  if (!source?.appointments.length) return null;

  const policy = await prisma.locationSettings.findUnique({
    where: { locationId: source.locationId },
    select: {
      clientCancellationEnabled: true,
      clientCancellationCutoffMinutes: true,
    },
  });

  return {
    locationId: source.locationId,
    businessId: source.businessId,
    bookingId: source.bookingId,
    appointmentIds: source.appointments.map((entry) => entry.id),
    windows: source.appointments.map((entry) => ({
      locationId: entry.locationId,
      startTime: entry.startTime,
      endTime: entry.endTime,
    })),
    availability: resolveCancellationAvailability({
      status: source.status,
      startTime: source.startTime,
      policy,
      now,
    }),
  };
}

export type CancelBookingResult =
  | { ok: true; target: CancelTarget }
  | { ok: false; reason: CancellationBlockReason | "NOT_FOUND" };

/**
 * Moves the visit to `CANCELLED_CLIENT`. The whole booking goes at once: a
 * client who cancels a two-service visit means both, and leaving the second
 * service standing alone would be a booking nobody made.
 */
export async function cancelBookingByToken(
  rawToken: string,
  now = new Date(),
): Promise<CancelBookingResult> {
  const target = await findCancellableBooking(rawToken, now);
  if (!target) return { ok: false, reason: "NOT_FOUND" };
  if (!target.availability.allowed) {
    return { ok: false, reason: target.availability.reason ?? "DISABLED" };
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.appointment.updateMany({
      where: { id: { in: target.appointmentIds } },
      data: { status: AppointmentStatus.CANCELLED_CLIENT },
    });
    if (target.bookingId) {
      await transaction.booking.update({
        where: { id: target.bookingId },
        data: { status: AppointmentStatus.CANCELLED_CLIENT },
      });
    }
  });

  return { ok: true, target };
}
