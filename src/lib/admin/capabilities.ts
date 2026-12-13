import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS, type Permission } from "~/lib/authorization/permissions";
import type { DashboardContext } from "~/lib/location/context";
import { notificationLocationIds } from "~/lib/notifications/access";
import type { NavCapabilities } from "./navigation";

/**
 * What this person may open, worked out once from their permissions.
 *
 * The dashboard layout, the settings hub and the command palette all need the
 * same answer, and when each of them derived it separately they disagreed —
 * a menu offering a page the server then refused. One function, one answer.
 */
export function navCapabilities(context: DashboardContext): NavCapabilities {
  const atAnyLocation = (permission: Permission) =>
    context.locations.some((location) =>
      hasPermission(context.actor, permission, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    );
  const forBusiness = (permission: Permission) =>
    hasPermission(context.actor, permission, {
      businessId: context.business.id,
    });

  return {
    canManageTeam: atAnyLocation(PERMISSIONS.WORKERS_VIEW),
    canManageSchedules: atAnyLocation(PERMISSIONS.SCHEDULES_MANAGE),
    canViewClients: atAnyLocation(PERMISSIONS.CLIENTS_VIEW),
    canViewWaitlist: atAnyLocation(PERMISSIONS.WAITLIST_VIEW),
    canViewNotifications: notificationLocationIds(context).length > 0,
    canManageSettings: atAnyLocation(PERMISSIONS.LOCATION_SETTINGS_MANAGE),
    canManageServices: atAnyLocation(PERMISSIONS.SERVICES_MANAGE),
    canManageBusinessSettings: forBusiness(
      PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
    ),
    canManageLocations:
      atAnyLocation(PERMISSIONS.LOCATION_SETTINGS_MANAGE) ||
      forBusiness(PERMISSIONS.LOCATIONS_CREATE),
    canCreateLocations: forBusiness(PERMISSIONS.LOCATIONS_CREATE),
    canManagePermissions: atAnyLocation(PERMISSIONS.PERMISSIONS_MANAGE),
    canManageTransfers: atAnyLocation(PERMISSIONS.TRANSFERS_CREATE),
  };
}
