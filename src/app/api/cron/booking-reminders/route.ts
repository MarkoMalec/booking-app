import { AppointmentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { env } from "~/env";
import { emailAutomationFromSettings } from "~/lib/email/automation";
import {
  reportNotification,
  sendBookingReminderNotification,
} from "~/lib/email/notifications";
import { pruneNotificationFailures } from "~/lib/notifications/failures";
import { prisma } from "~/lib/prisma";

/**
 * Reminder sweep. Call it on a schedule (Vercel Cron, GitHub Actions, any
 * scheduler) at least as often as the shortest configured lead time:
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/booking-reminders
 *
 * Each booking is claimed by stamping `reminderSentAt` before the e-mail is
 * sent, so overlapping runs cannot double-send. A hard delivery failure clears
 * the stamp again so the next run retries while the visit is still ahead.
 */

const MAX_PER_RUN = 200;

const CANCELLED = [
  AppointmentStatus.CANCELLED_CLIENT,
  AppointmentStatus.CANCELLED_SALON,
  AppointmentStatus.NO_SHOW,
];

export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 },
    );
  }
  if (
    request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}` &&
    request.nextUrl.searchParams.get("secret") !== env.CRON_SECRET
  ) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const businesses = await prisma.businessSettings.findMany({
    select: { businessId: true, emailAutomation: true },
  });

  let claimed = 0;
  let sent = 0;
  let failed = 0;

  for (const business of businesses) {
    const automation = emailAutomationFromSettings(business);
    if (!automation.sendBookingReminder) continue;
    if (claimed >= MAX_PER_RUN) break;

    const dueBefore = new Date(
      now.getTime() + automation.reminderLeadMinutes * 60_000,
    );
    const window = { gte: now, lte: dueBefore };
    const take = MAX_PER_RUN - claimed;

    const [bookings, appointments] = await Promise.all([
      prisma.booking.findMany({
        where: {
          businessId: business.businessId,
          reminderSentAt: null,
          startTime: window,
          status: { notIn: CANCELLED },
          email: { not: null },
        },
        select: { id: true },
        take,
      }),
      prisma.appointment.findMany({
        where: {
          businessId: business.businessId,
          bookingId: null,
          reminderSentAt: null,
          startTime: window,
          status: { notIn: CANCELLED },
          email: { not: null },
        },
        select: { id: true },
        take,
      }),
    ]);

    const targets = [
      ...bookings.map((booking) => ({
        kind: "booking" as const,
        id: booking.id,
      })),
      ...appointments.map((appointment) => ({
        kind: "appointment" as const,
        id: appointment.id,
      })),
    ].slice(0, take);

    for (const target of targets) {
      const claim =
        target.kind === "booking"
          ? await prisma.booking.updateMany({
              where: { id: target.id, reminderSentAt: null },
              data: { reminderSentAt: now },
            })
          : await prisma.appointment.updateMany({
              where: { id: target.id, reminderSentAt: null },
              data: { reminderSentAt: now },
            });
      if (claim.count !== 1) continue;
      claimed += 1;

      // Wrapped so a reminder nobody was awake to watch still leaves a record
      // staff can find in the morning.
      const outcome = await reportNotification(
        sendBookingReminderNotification(
          target.kind === "booking"
            ? { bookingId: target.id }
            : { appointmentId: target.id },
        ),
      );
      if (outcome.sent) {
        sent += 1;
        continue;
      }
      // Only transient failures are worth retrying; a missing recipient is not.
      if (outcome.reason === "SEND_FAILED") {
        failed += 1;
        if (target.kind === "booking") {
          await prisma.booking.update({
            where: { id: target.id },
            data: { reminderSentAt: null },
          });
        } else {
          await prisma.appointment.update({
            where: { id: target.id },
            data: { reminderSentAt: null },
          });
        }
      }
    }
  }

  // Retention rides along rather than owning a schedule. A 60-day cutoff does
  // not need checking this often, but the sweep has to run on the reminder
  // cadence and one indexed delete that matches nothing is cheaper than a
  // second cron to maintain.
  const pruned = await pruneNotificationFailures();

  return NextResponse.json({
    checkedAt: now.toISOString(),
    claimed,
    sent,
    failed,
    prunedFailures: pruned.count,
  });
}

export const dynamic = "force-dynamic";
