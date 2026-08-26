import type { NextRequest } from "next/server";
import { getPublicBookingConfirmation } from "~/lib/public-booking/confirmation";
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

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
