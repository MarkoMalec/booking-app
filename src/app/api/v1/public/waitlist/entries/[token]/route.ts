import type { NextRequest } from "next/server";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";
import {
  cancelWaitlistEntryByToken,
  getPublicWaitlistEntry,
} from "~/lib/waitlist/offers";

/** The self-service link from the "you are on the list" e-mail. */

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { token } = await context.params;
  const entry = await getPublicWaitlistEntry(token);
  return entry
    ? publicJson(request, entry)
    : publicJson(
        request,
        { error: "Poveznica nije ispravna ili je istekla." },
        { status: 404 },
      );
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { token } = await context.params;
  const cancelled = await cancelWaitlistEntryByToken(token);
  return cancelled
    ? publicJson(request, { version: "v1", status: "CANCELLED" })
    : publicJson(
        request,
        { error: "Prijava je već zatvorena ili poveznica nije ispravna." },
        { status: 409 },
      );
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
