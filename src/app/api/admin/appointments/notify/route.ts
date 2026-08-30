import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { canManageAppointment } from "~/lib/authorization/check";
import { buildBookingEmailData } from "~/lib/email/bookingEmailData";
import { sendBookingChangedNotification } from "~/lib/email/notifications";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

/**
 * Manual "notify client about a change". Never triggered automatically —
 * staff move appointments in the scheduler far too often for that to be safe.
 */

const isoDateTime = z.string().datetime({ offset: true });

const notifyRequestSchema = z
  .object({
    appointmentId: z.string().cuid(),
    // CURRENT: the appointment was already updated, describe it as it stands.
    // CUSTOM: staff describe the new appointment; the stored values become the
    // "previous" side of the comparison.
    mode: z.enum(["CURRENT", "CUSTOM"]),
    override: z
      .object({
        startTime: isoDateTime,
        endTime: isoDateTime,
        serviceName: z.string().trim().min(1).max(120),
        workerName: z.string().trim().min(1).max(120),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((value) => value.mode !== "CUSTOM" || value.override !== undefined, {
    message: "Unesite nove podatke o terminu.",
    path: ["override"],
  })
  .refine(
    (value) =>
      !value.override ||
      new Date(value.override.startTime) < new Date(value.override.endTime),
    { message: "Završetak mora biti nakon početka.", path: ["override"] },
  );

async function authorizeAppointment(appointmentId: string) {
  const context = await getDashboardApiContext();
  if (!context) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) {
    return { ok: false as const, response: subscriptionBlock };
  }
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, businessId: context.business.id },
    select: { id: true, locationId: true, workerId: true, bookingId: true },
  });
  if (!appointment) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Termin nije pronađen." },
        { status: 404 },
      ),
    };
  }
  if (
    !canManageAppointment(context.actor, {
      businessId: context.business.id,
      locationId: appointment.locationId,
      workerId: appointment.workerId,
    })
  ) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Nemate ovlasti za ovaj termin." },
        { status: 403 },
      ),
    };
  }
  return { ok: true as const, appointment };
}

/** Prefills the notification dialog with what the client would receive today. */
export async function GET(request: NextRequest) {
  const appointmentId = request.nextUrl.searchParams.get("appointmentId") ?? "";
  if (!z.string().cuid().safeParse(appointmentId).success) {
    return NextResponse.json({ error: "Neispravan termin." }, { status: 400 });
  }
  const access = await authorizeAppointment(appointmentId);
  if (!access.ok) return access.response;

  const context = await buildBookingEmailData({ appointmentId });
  if (!context) {
    return NextResponse.json(
      { error: "Podaci o terminu nisu dostupni." },
      { status: 404 },
    );
  }
  const { booking } = context.data;
  return NextResponse.json({
    recipientEmail: context.recipientEmail,
    customerName: booking.customerName,
    startTime: booking.startTime,
    endTime: booking.endTime,
    timeZone: context.data.business.timezone,
    serviceName: booking.segments[0]?.serviceName ?? "",
    workerName: booking.segments[0]?.workerName ?? "",
    segmentCount: booking.segments.length,
  });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = notifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Podaci obavijesti nisu ispravni.",
      },
      { status: 400 },
    );
  }
  const access = await authorizeAppointment(parsed.data.appointmentId);
  if (!access.ok) return access.response;

  const target = access.appointment.bookingId
    ? { bookingId: access.appointment.bookingId }
    : { appointmentId: access.appointment.id };

  if (parsed.data.mode === "CURRENT") {
    const outcome = await sendBookingChangedNotification(target);
    return respond(outcome);
  }

  const override = parsed.data.override!;
  const stored = await buildBookingEmailData(target);
  if (!stored) {
    return NextResponse.json(
      { error: "Podaci o terminu nisu dostupni." },
      { status: 404 },
    );
  }
  const outcome = await sendBookingChangedNotification(target, {
    previous: {
      startTime: stored.data.booking.startTime,
      endTime: stored.data.booking.endTime,
    },
    override: {
      startTime: override.startTime,
      endTime: override.endTime,
      segments: [
        {
          serviceName: override.serviceName,
          workerName: override.workerName,
          startTime: override.startTime,
          endTime: override.endTime,
          price: stored.data.booking.totalPrice,
        },
      ],
    },
  });
  return respond(outcome);
}

function respond(
  outcome: Awaited<ReturnType<typeof sendBookingChangedNotification>>,
) {
  if (outcome.sent) return NextResponse.json({ sent: true });
  const messages: Record<string, { message: string; status: number }> = {
    NO_RECIPIENT: {
      message: "Klijent nema spremljenu e-mail adresu.",
      status: 422,
    },
    NOT_FOUND: { message: "Termin nije pronađen.", status: 404 },
    NOT_CONFIGURED: {
      message: "Slanje e-maila nije konfigurirano (RESEND_API_KEY, EMAIL_FROM).",
      status: 503,
    },
    DISABLED: { message: "Slanje ove poruke je isključeno.", status: 409 },
    SEND_FAILED: { message: "Slanje e-maila nije uspjelo.", status: 502 },
  };
  const mapped = messages[outcome.reason] ?? {
    message: "Slanje e-maila nije uspjelo.",
    status: 500,
  };
  return NextResponse.json(
    { sent: false, error: outcome.error ?? mapped.message },
    { status: mapped.status },
  );
}
