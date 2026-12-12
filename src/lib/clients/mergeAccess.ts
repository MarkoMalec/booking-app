import { NextResponse } from "next/server";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardApiContext } from "~/lib/location/context";

/**
 * Owner-only, for the same reason single-client deletion is: a merge archives
 * profiles. Shared by the merge route and the duplicate finder.
 */
type Access =
  { ok: true; businessId: string } | { ok: false; response: NextResponse };

export async function requireMergeAccess(write: boolean): Promise<Access> {
  const dashboard = await getDashboardApiContext();
  if (!dashboard) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (write) {
    const blocked = await subscriptionWriteBlock(dashboard);
    if (blocked) return { ok: false, response: blocked };
  }
  const permitted = hasPermission(
    dashboard.actor,
    write ? PERMISSIONS.CLIENTS_MANAGE : PERMISSIONS.CLIENTS_VIEW,
    {
      businessId: dashboard.business.id,
      locationId: dashboard.activeLocation?.id,
    },
  );
  if (!permitted || dashboard.actor.businessRole !== "OWNER") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Samo vlasnik može spajati klijente." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, businessId: dashboard.business.id };
}
