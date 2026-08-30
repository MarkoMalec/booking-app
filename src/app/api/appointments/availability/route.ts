import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { generateSlots, SchedulingError } from "~/lib/scheduling/slotGenerator";
import { availabilityQuerySchema } from "~/lib/scheduling/contracts";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const parsed = availabilityQuerySchema.safeParse(
      Object.fromEntries(new URL(req.url).searchParams),
    );
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid availability request.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const context = await getDashboardApiContext();
    if (!context) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    const subscriptionBlock = await subscriptionWriteBlock(context);
    if (subscriptionBlock) return subscriptionBlock;
    const locationId = parsed.data.locationId ?? context.activeLocation?.id;
    if (!locationId) {
      return NextResponse.json(
        { error: "Select a location." },
        { status: 400 },
      );
    }
    if (
      !hasPermission(context.actor, PERMISSIONS.SCHEDULES_VIEW, {
        businessId: context.business.id,
        locationId,
      })
    ) {
      return NextResponse.json({ error: "Location access denied." }, { status: 403 });
    }
    const slots = await generateSlots({
      businessId: context.business.id,
      locationId,
      workerId: parsed.data.workerId,
      serviceId: parsed.data.serviceId,
      date: parsed.data.date,
      maxSlots: parsed.data.maxSlots,
      excludeAppointmentId: parsed.data.excludeAppointmentId,
      ignoreBookingWindow: true,
    });
    return NextResponse.json({ businessSlug: context.business.slug, locationId, slots });
  } catch (e) {
    const isBadRequest = e instanceof SchedulingError;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to generate slots." },
      { status: isBadRequest ? 400 : 500 },
    );
  }
}
