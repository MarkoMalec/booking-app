import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authorizeWaitlistEntry } from "~/lib/waitlist/adminAccess";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { findOfferableSlots } from "~/lib/waitlist/engine";
import { WaitlistError } from "~/lib/waitlist/entries";

/** Slots this request could be filled with right now. */

type RouteContext = { params: Promise<{ entryId: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { entryId } = await context.params;
  const authorized = await authorizeWaitlistEntry(
    entryId,
    PERMISSIONS.WAITLIST_VIEW,
  );
  if (!authorized.ok) return authorized.response;

  try {
    const result = await findOfferableSlots({
      businessId: authorized.access.context.business.id,
      entryId,
    });
    return NextResponse.json({
      timezone: result.timezone,
      slots: result.slots,
    });
  } catch (error) {
    if (error instanceof WaitlistError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Slobodne termine nije moguće izračunati." },
      { status: 500 },
    );
  }
}
