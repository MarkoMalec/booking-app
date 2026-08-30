import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { planLimitBlock } from "~/lib/api/authorization";
import {
  reportNotification,
  sendBookingConfirmedNotification,
} from "~/lib/email/notifications";
import { prisma } from "~/lib/prisma";
import {
  createPublicAppointment,
  isPublicBookingOverlapError,
  SchedulingError,
  WaitlistOfferUnavailableError,
} from "~/lib/public-booking/createAppointment";
import { broadcastAppointmentInvalidation } from "~/lib/realtime/appointments";
import { authorizeWaitlistEntry } from "~/lib/waitlist/adminAccess";
import { findOfferableSlots } from "~/lib/waitlist/engine";
import { WaitlistError } from "~/lib/waitlist/entries";

/**
 * "Just book it for them." Staff take the decision on the client's behalf --
 * the phone call already happened -- so the entry closes as BOOKED with no
 * offer, no token and no waiting.
 */

type RouteContext = { params: Promise<{ entryId: string }> };

const requestSchema = z
  .object({
    startTime: z.string().datetime({ offset: true }),
    workerId: z.number().int().positive(),
    notifyClient: z.boolean().optional().default(true),
  })
  .strict();

export async function POST(request: NextRequest, context: RouteContext) {
  const { entryId } = await context.params;
  const authorized = await authorizeWaitlistEntry(entryId);
  if (!authorized.ok) return authorized.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Odabrani termin nije ispravan." },
      { status: 400 },
    );
  }

  const businessId = authorized.access.context.business.id;
  const limitBlock = await planLimitBlock(businessId, "appointments");
  if (limitBlock) return limitBlock;

  const entry = await prisma.waitlistEntry.findFirst({
    where: { id: entryId, businessId },
    select: {
      serviceIds: true,
      workerId: true,
      name: true,
      phone: true,
      email: true,
      note: true,
      locationId: true,
    },
  });
  if (!entry) {
    return NextResponse.json(
      { error: "Prijava nije pronađena." },
      { status: 404 },
    );
  }

  try {
    const { slots } = await findOfferableSlots({ businessId, entryId });
    const slot = slots.find(
      (candidate) =>
        new Date(candidate.startTime).getTime() ===
          new Date(parsed.data.startTime).getTime() &&
        candidate.workerId === parsed.data.workerId,
    );
    if (!slot) {
      return NextResponse.json(
        { error: "Taj termin više nije slobodan za ovaj zahtjev." },
        { status: 409 },
      );
    }

    const result = await createPublicAppointment({
      business: {
        id: businessId,
        slug: authorized.access.context.business.slug,
        locationId: entry.locationId,
      },
      data: {
        serviceIds: entry.serviceIds,
        workerId: entry.workerId ?? undefined,
        startTime: new Date(slot.startTime),
        segments: slot.segments.map((segment) => ({
          serviceId: segment.serviceId,
          workerId: segment.workerId,
          startTime: new Date(segment.startTime),
          endTime: new Date(segment.endTime),
        })),
        name: entry.name,
        phone: entry.phone,
        email: entry.email ?? "",
        description: entry.note?.slice(0, 160) ?? "",
      },
      idempotencyKey: `waitlist-staff-${entryId}`,
      waitlist: { entryId },
    });

    after(() =>
      Promise.all([
        broadcastAppointmentInvalidation([entry.locationId]),
        parsed.data.notifyClient
          ? reportNotification(
              "booking confirmed",
              sendBookingConfirmedNotification({ bookingId: result.bookingId }),
            )
          : null,
      ]),
    );
    return NextResponse.json(
      { entryId, bookingId: result.bookingId, startTime: slot.startTime },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof WaitlistOfferUnavailableError) {
      return NextResponse.json(
        { error: "Prijava je u međuvremenu promijenila status." },
        { status: 409 },
      );
    }
    if (error instanceof WaitlistError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (
      isPublicBookingOverlapError(error) ||
      (error instanceof SchedulingError && error.code === "NOT_AVAILABLE")
    ) {
      return NextResponse.json(
        { error: "Odabrani termin više nije slobodan." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Termin nije moguće rezervirati." },
      { status: 500 },
    );
  }
}
