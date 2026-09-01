import "server-only";

import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import type { DashboardContext } from "~/lib/location/context";

/**
 * Locations whose undelivered notifications this staff member may see and
 * retry. Anyone who can see every appointment at a location can see who was
 * not told about one; a worker who only sees their own cannot.
 */
export function notificationLocationIds(context: DashboardContext) {
  return context.locations
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_VIEW_ALL, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    )
    .map((location) => location.id);
}

/**
 * The same list narrowed to whatever the dashboard is currently showing, so the
 * badge and the page agree with the location picker above them.
 */
export function activeNotificationLocationIds(context: DashboardContext) {
  const permitted = notificationLocationIds(context);
  const active = context.activeLocation;
  return active ? permitted.filter((id) => id === active.id) : permitted;
}
