import { headers } from "next/headers";
import { NextResponse } from "next/server";
import type { Permission } from "~/lib/authorization/permissions";
import { hasPermission } from "~/lib/authorization/check";
import {
  getDashboardApiContext,
  type DashboardContext,
} from "~/lib/location/context";
import { REQUEST_METHOD_HEADER, isWriteMethod } from "~/lib/admin/routes";
import { checkLimit, type LimitKind } from "~/lib/billing/access";

function unauthenticated() {
  return NextResponse.json({ error: "Authentication required." }, { status: 401 });
}

function forbidden() {
  return NextResponse.json({ error: "You do not have permission for this action." }, { status: 403 });
}

/**
 * 402 rather than 403: the caller has the permission, the business does not
 * have the entitlement. The `code` lets the UI offer an activation prompt
 * instead of a generic error.
 */
function paymentRequired(message: string, code: string) {
  return NextResponse.json({ error: message, code }, { status: 402 });
}

/**
 * Refuses writes for a business whose subscription is suspended or cancelled.
 *
 * A demo business is *not* blocked here: it may use the whole dashboard. What a
 * demo cannot do is reach the outside world, which is enforced where that
 * actually happens (public booking, e-mail) and by the plan caps.
 *
 * Fails closed. The request method comes from a header the middleware always
 * overwrites; if it is missing, the request came from a path the middleware
 * does not cover and cannot be proven to be a read.
 */
export async function subscriptionWriteBlock(
  context: DashboardContext,
): Promise<NextResponse | null> {
  if (!context.entitlements.isReadOnly) return null;

  const method = (await headers()).get(REQUEST_METHOD_HEADER);
  if (method !== null && !isWriteMethod(method)) return null;

  return paymentRequired(
    "Pretplata nije aktivna. Podaci su vidljivi, ali promjene nisu moguće.",
    "SUBSCRIPTION_INACTIVE",
  );
}

export async function requireBusinessPermission(permission: Permission) {
  const context = await getDashboardApiContext();
  if (!context) return { ok: false as const, response: unauthenticated() };

  const blocked = await subscriptionWriteBlock(context);
  if (blocked) return { ok: false as const, response: blocked };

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

  const blocked = await subscriptionWriteBlock(context);
  if (blocked) return { ok: false as const, response: blocked };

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

/**
 * Enforces a plan cap immediately before a record is created. Returns a
 * response to send, or `null` when there is room.
 */
export async function planLimitBlock(
  businessId: string,
  kind: LimitKind,
  additional = 1,
): Promise<NextResponse | null> {
  const check = await checkLimit(businessId, kind, additional);
  return check.ok ? null : paymentRequired(check.message, "PLAN_LIMIT_REACHED");
}

export function permissionDeniedResponse() {
  return forbidden();
}
