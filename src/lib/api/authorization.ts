import { NextResponse } from "next/server";
import type { Permission } from "~/lib/authorization/permissions";
import { hasPermission } from "~/lib/authorization/check";
import { getDashboardApiContext } from "~/lib/location/context";

function unauthenticated() {
  return NextResponse.json({ error: "Authentication required." }, { status: 401 });
}

function forbidden() {
  return NextResponse.json({ error: "You do not have permission for this action." }, { status: 403 });
}

export async function requireBusinessPermission(permission: Permission) {
  const context = await getDashboardApiContext();
  if (!context) return { ok: false as const, response: unauthenticated() };
  if (
    !hasPermission(context.actor, permission, {
      businessId: context.business.id,
    })
  ) {
    return { ok: false as const, response: forbidden() };
  }
  return { ok: true as const, context };
}

export async function requireLocationPermission(
  permission: Permission,
  requestedLocationId?: string | null,
) {
  const context = await getDashboardApiContext();
  if (!context) return { ok: false as const, response: unauthenticated() };
  const locationId = requestedLocationId ?? context.activeLocation?.id;
  if (!locationId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Select a location before performing this action." },
        { status: 400 },
      ),
    };
  }
  const location = context.locations.find((entry) => entry.id === locationId);
  if (
    !location ||
    !hasPermission(context.actor, permission, {
      businessId: context.business.id,
      locationId,
    })
  ) {
    return { ok: false as const, response: forbidden() };
  }
  return { ok: true as const, context, location };
}

export function permissionDeniedResponse() {
  return forbidden();
}
