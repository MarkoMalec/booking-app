import type { NextRequest } from "next/server";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";
import { getPublicBookingCatalog } from "~/lib/public-booking/catalog";

type RouteContext = { params: Promise<{ businessSlug: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { businessSlug } = await context.params;
  const catalog = await getPublicBookingCatalog(
    businessSlug,
    request.nextUrl.searchParams.get("locationSlug") ?? undefined,
  );
  return catalog
    ? publicJson(request, catalog)
    : publicJson(
        request,
        { error: "Booking business not found." },
        { status: 404 },
      );
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
