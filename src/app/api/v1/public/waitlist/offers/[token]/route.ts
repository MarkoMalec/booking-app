import { after } from "next/server";
import type { NextRequest } from "next/server";
import {
  reportNotification,
  sendBookingConfirmedNotification,
} from "~/lib/email/notifications";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";
import { broadcastAppointmentInvalidation } from "~/lib/realtime/appointments";
import { waitlistOfferResponseSchema } from "~/lib/waitlist/contracts";
import { sendWaitlistDispatches } from "~/lib/waitlist/dispatch";
import { runWaitlist } from "~/lib/waitlist/engine";
import {
  acceptWaitlistOffer,
  declineWaitlistOffer,
  getPublicWaitlistOffer,
} from "~/lib/waitlist/offers";

/** The claim link from the "a slot opened up" e-mail. */

type RouteContext = { params: Promise<{ token: string }> };

/** Hands the slot to whoever is next, instead of waiting for the deadline. */
function advanceQueue(input: {
  businessId: string;
  locationId: string;
  date: string;
}) {
  return async () => {
    const result = await runWaitlist({
      locationId: input.locationId,
      businessId: input.businessId,
      dates: [input.date],
    });
    await sendWaitlistDispatches(result.dispatches);
  };
}

export async function GET(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { token } = await context.params;
  const offer = await getPublicWaitlistOffer(token);
  return offer
    ? publicJson(request, offer)
    : publicJson(
        request,
        { error: "Poveznica nije ispravna ili je istekla." },
        { status: 404 },
      );
}

export async function POST(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { token } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return publicJson(
      request,
      { error: "Neispravan zahtjev." },
      { status: 400 },
    );
  }
  const parsed = waitlistOfferResponseSchema.safeParse(body);
  if (!parsed.success) {
    return publicJson(
      request,
      { error: "Odgovor nije ispravan." },
      { status: 400 },
    );
  }

  if (parsed.data.action === "DECLINE") {
    const declined = await declineWaitlistOffer(token);
    if (!declined.ok) {
      return publicJson(request, { error: declined.message }, { status: 409 });
    }
    after(advanceQueue(declined));
    return publicJson(request, { version: "v1", status: "DECLINED" });
  }

  const claimed = await acceptWaitlistOffer(token);
  if (!claimed.ok) {
    return publicJson(
      request,
      { error: claimed.message, code: claimed.reason },
      { status: claimed.reason === "NOT_FOUND" ? 404 : 409 },
    );
  }

  const confirmationUrl = new URL("/confirmation", request.nextUrl.origin);
  confirmationUrl.searchParams.set("token", claimed.confirmationToken);
  after(() =>
    Promise.all([
      broadcastAppointmentInvalidation([claimed.locationId]),
      reportNotification(
        "booking confirmed",
        sendBookingConfirmedNotification({ bookingId: claimed.bookingId }),
      ),
      // Whoever lost this race is back in the queue; give them the next thing
      // that fits on the same day straight away.
      advanceQueue(claimed)(),
    ]),
  );

  return publicJson(request, {
    version: "v1",
    status: "ACCEPTED",
    bookingId: claimed.bookingId,
    confirmationToken: claimed.confirmationToken,
    confirmationUrl: confirmationUrl.toString(),
  });
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
