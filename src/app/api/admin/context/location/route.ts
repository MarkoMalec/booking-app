import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getDashboardApiContext } from "~/lib/location/context";
import {
  ACTIVE_LOCATION_COOKIE,
  ALL_LOCATIONS_VALUE,
} from "~/lib/location/context";

const schema = z.object({ locationId: z.string().min(1).max(128) }).strict();

// Compatibility for already-open dashboard tabs. New navigation uses scoped links.
export async function POST(request: NextRequest) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid location." }, { status: 400 });
  }

  const canUseAll =
    context.actor.businessRole === "OWNER" ||
    context.actor.locationMemberships.some(
      (membership) => membership.role === "MANAGER",
    );
  const isAllowedLocation = context.locations.some(
    (location) => location.id === parsed.data.locationId,
  );
  if (
    !isAllowedLocation &&
    !(parsed.data.locationId === ALL_LOCATIONS_VALUE && canUseAll)
  ) {
    return NextResponse.json(
      { error: "Location access denied." },
      { status: 403 },
    );
  }

  (await cookies()).set(ACTIVE_LOCATION_COOKIE, parsed.data.locationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return NextResponse.json({ success: true });
}
