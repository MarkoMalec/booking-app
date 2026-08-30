import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { canManageAppointment } from "~/lib/authorization/check";
import { getDashboardApiContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { countWaitingForWindows } from "~/lib/waitlist/triggers";

/**
 * "How many people want this slot?" — asked by the cancel dialog before staff
 * commit, because that is the moment the waiting list is worth something to
 * them. One indexed count; no slot generation.
 */

const querySchema = z.object({ appointmentId: z.string().cuid() });

export async function GET(request: NextRequest) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const parsed = querySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }

  const appointment = await prisma.appointment.findFirst({
    where: {
      id: parsed.data.appointmentId,
      businessId: context.business.id,
    },
    select: {
      locationId: true,
      workerId: true,
      startTime: true,
      endTime: true,
      booking: {
        select: {
          appointments: {
            select: { locationId: true, startTime: true, endTime: true },
          },
        },
      },
    },
  });
  if (!appointment) {
    return NextResponse.json({ waiting: 0 });
  }
  if (
    !canManageAppointment(context.actor, {
      businessId: context.business.id,
      locationId: appointment.locationId,
      workerId: appointment.workerId,
    })
  ) {
    return NextResponse.json({ waiting: 0 });
  }

  const freed = (appointment.booking?.appointments ?? [appointment]).map(
    (entry) => ({
      locationId: entry.locationId,
      startTime: entry.startTime,
      endTime: entry.endTime,
    }),
  );
  const waiting = await countWaitingForWindows({
    businessId: context.business.id,
    freed,
  });
  return NextResponse.json({ waiting });
}
