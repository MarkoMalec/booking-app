import { after } from "next/server";
import type { NextRequest } from "next/server";
import { getPublicBookingConfirmation } from "~/lib/public-booking/confirmation";
import {
  cancelBookingByToken,
  type CancellationBlockReason,
} from "~/lib/public-booking/cancelBooking";
import { broadcastAppointmentChange } from "~/lib/realtime/appointments";
import { refillFromWaitlist } from "~/lib/waitlist/triggers";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { token } = await context.params;
  const confirmation = await getPublicBookingConfirmation(token);
  return confirmation
    ? publicJson(request, confirmation)
    : publicJson(
        request,
        { error: "Confirmation link is invalid or expired." },
        { status: 404 },
      );
}

/** Why the link is refusing, in the words the client sees. */
const REFUSALS: Record<CancellationBlockReason | "NOT_FOUND", string> = {
  NOT_FOUND: "Poveznica nije ispravna ili je istekla.",
  DISABLED: "Ovaj salon ne omogućuje otkazivanje putem poveznice.",
  TOO_LATE: "Termin je preblizu da bi se otkazao putem poveznice.",
  PASSED: "Termin je već započeo.",
  ALREADY_CANCELLED: "Termin je već otkazan.",
};

/**
 * The client calling off their own visit. `DELETE` rather than a verb in the
 * body: the link points at one booking and this removes it from the schedule.
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { token } = await context.params;
  const result = await cancelBookingByToken(token);
  if (!result.ok) {
    return publicJson(
      request,
      { error: REFUSALS[result.reason] },
      { status: result.reason === "NOT_FOUND" ? 404 : 409 },
    );
  }

  // The freed chair is worth more than the response time, so the waiting list
  // and the calendar are told after the client already has their answer --
  // the same order the staff-side cancellation uses.
  after(() =>
    Promise.all([
      refillFromWaitlist({
        businessId: result.target.businessId,
        freed: result.target.windows,
      }),
      broadcastAppointmentChange([result.target.locationId], {
        action: "deleted",
        appointmentId: result.target.appointmentIds[0] ?? "",
        deletedAppointmentIds: result.target.appointmentIds,
      }),
    ]),
  );

  return publicJson(request, { version: "v1", status: "CANCELLED_CLIENT" });
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
