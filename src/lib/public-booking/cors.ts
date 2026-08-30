import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isPublicBookingOriginAllowed } from "~/lib/public-booking/origins";

function addCorsHeaders(request: NextRequest, response: NextResponse) {
  const origin = request.headers.get("origin");
  if (origin && isPublicBookingOriginAllowed(origin, request.nextUrl.origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
  }
  response.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Idempotency-Key",
  );
  response.headers.set(
    "Access-Control-Allow-Methods",
    "GET, POST, DELETE, OPTIONS",
  );
  response.headers.set("Access-Control-Max-Age", "86400");
  return response;
}

export function publicJson(
  request: NextRequest,
  body: unknown,
  init?: { status?: number },
) {
  return addCorsHeaders(
    request,
    NextResponse.json(body, { status: init?.status ?? 200 }),
  );
}

export function rejectDisallowedPublicOrigin(
  request: NextRequest,
): NextResponse | null {
  const origin = request.headers.get("origin");
  return isPublicBookingOriginAllowed(origin, request.nextUrl.origin)
    ? null
    : publicJson(request, { error: "Origin is not allowed." }, { status: 403 });
}

export function publicOptions(request: NextRequest) {
  const rejected = rejectDisallowedPublicOrigin(request);
  return (
    rejected ?? addCorsHeaders(request, new NextResponse(null, { status: 204 }))
  );
}
