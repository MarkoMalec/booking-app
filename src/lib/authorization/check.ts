import type { AuthorizationActor } from "./actor.ts";
import { PERMISSIONS, type Permission } from "./permissions.ts";

type PermissionResource = {
  businessId: string;
  locationId?: string | null;
  workerId?: number | null;
};

const MANAGER_LOCATION_DEFAULTS = new Set<Permission>([
  PERMISSIONS.BUSINESS_VIEW,
  PERMISSIONS.LOCATION_VIEW,
  PERMISSIONS.LOCATION_SETTINGS_MANAGE,
  PERMISSIONS.BOOKING_INTERVALS_MANAGE,
  PERMISSIONS.WORKERS_VIEW,
  PERMISSIONS.WORKERS_MANAGE,
  PERMISSIONS.SCHEDULES_VIEW,
  PERMISSIONS.SCHEDULES_MANAGE,
  PERMISSIONS.APPOINTMENTS_VIEW_ALL,
  PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
  PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS,
  PERMISSIONS.CLIENTS_VIEW,
  PERMISSIONS.CLIENTS_MANAGE,
  PERMISSIONS.WAITLIST_VIEW,
  PERMISSIONS.WAITLIST_MANAGE,
  PERMISSIONS.SERVICES_MANAGE,
  PERMISSIONS.TRANSFERS_CREATE,
  PERMISSIONS.TRANSFERS_APPROVE,
  PERMISSIONS.PERMISSIONS_MANAGE,
]);

const MANAGER_CROSS_LOCATION_DEFAULTS = new Set<Permission>([
  PERMISSIONS.BUSINESS_VIEW,
  PERMISSIONS.LOCATION_VIEW,
  PERMISSIONS.WORKERS_VIEW,
  PERMISSIONS.SCHEDULES_VIEW,
  PERMISSIONS.APPOINTMENTS_VIEW_ALL,
]);

const VIEWER_LOCATION_DEFAULTS = new Set<Permission>([
  PERMISSIONS.BUSINESS_VIEW,
  PERMISSIONS.LOCATION_VIEW,
  PERMISSIONS.WORKERS_VIEW,
  PERMISSIONS.SCHEDULES_VIEW,
  PERMISSIONS.APPOINTMENTS_VIEW_ALL,
]);

const WORKER_DEFAULTS = new Set<Permission>([
  PERMISSIONS.BUSINESS_VIEW,
  PERMISSIONS.LOCATION_VIEW,
  PERMISSIONS.SCHEDULES_VIEW,
  PERMISSIONS.APPOINTMENTS_VIEW_OWN,
  PERMISSIONS.APPOINTMENTS_MANAGE_OWN,
]);

function matchingOverrides(
  actor: AuthorizationActor,
  permission: Permission,
  locationId?: string | null,
) {
  return actor.permissionOverrides.filter(
    (override) =>
      override.permission === permission &&
      (override.scope === "BUSINESS" || override.locationId === locationId),
  );
}

export function hasPermission(
  actor: AuthorizationActor,
  permission: Permission,
  resource: PermissionResource,
): boolean {
  if (
    actor.membershipStatus !== "ACTIVE" ||
    actor.businessId !== resource.businessId
  ) {
    return false;
  }

  if (actor.businessRole === "OWNER") return true;

  const overrides = matchingOverrides(actor, permission, resource.locationId);
  if (overrides.some((override) => override.effect === "DENY")) return false;
  if (overrides.some((override) => override.effect === "ALLOW")) return true;

  const activeLocationMembership = resource.locationId
    ? actor.locationMemberships.find(
        (membership) => membership.locationId === resource.locationId,
      )
    : undefined;
  const isManagerAnywhere = actor.locationMemberships.some(
    (membership) => membership.role === "MANAGER",
  );

  if (activeLocationMembership?.role === "MANAGER") {
    return MANAGER_LOCATION_DEFAULTS.has(permission);
  }
  if (activeLocationMembership?.role === "VIEWER") {
    return VIEWER_LOCATION_DEFAULTS.has(permission);
  }
  if (isManagerAnywhere && MANAGER_CROSS_LOCATION_DEFAULTS.has(permission)) {
    return true;
  }

  if (
    resource.locationId &&
    actor.workerLocationIds.includes(resource.locationId) &&
    WORKER_DEFAULTS.has(permission)
  ) {
    if (
      (permission === PERMISSIONS.APPOINTMENTS_VIEW_OWN ||
        permission === PERMISSIONS.APPOINTMENTS_MANAGE_OWN) &&
      resource.workerId != null
    ) {
      return resource.workerId === actor.workerId;
    }
    return true;
  }

  const impliedBy: Partial<Record<Permission, Permission[]>> = {
    [PERMISSIONS.LOCATION_VIEW]: [
      PERMISSIONS.LOCATION_MANAGE,
      PERMISSIONS.LOCATION_SETTINGS_MANAGE,
      PERMISSIONS.BOOKING_INTERVALS_MANAGE,
      PERMISSIONS.WORKERS_VIEW,
      PERMISSIONS.WORKERS_MANAGE,
      PERMISSIONS.SCHEDULES_VIEW,
      PERMISSIONS.SCHEDULES_MANAGE,
      PERMISSIONS.APPOINTMENTS_VIEW_ALL,
      PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
      PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS,
      PERMISSIONS.APPOINTMENTS_VIEW_OWN,
      PERMISSIONS.APPOINTMENTS_MANAGE_OWN,
      PERMISSIONS.CLIENTS_VIEW,
      PERMISSIONS.CLIENTS_MANAGE,
      PERMISSIONS.WAITLIST_VIEW,
      PERMISSIONS.WAITLIST_MANAGE,
      PERMISSIONS.SERVICES_MANAGE,
      PERMISSIONS.TRANSFERS_CREATE,
      PERMISSIONS.TRANSFERS_APPROVE,
      PERMISSIONS.PERMISSIONS_MANAGE,
    ],
    [PERMISSIONS.WORKERS_VIEW]: [PERMISSIONS.WORKERS_MANAGE],
    [PERMISSIONS.SCHEDULES_VIEW]: [PERMISSIONS.SCHEDULES_MANAGE],
    [PERMISSIONS.APPOINTMENTS_VIEW_ALL]: [PERMISSIONS.APPOINTMENTS_MANAGE_ALL],
    [PERMISSIONS.APPOINTMENTS_VIEW_OWN]: [PERMISSIONS.APPOINTMENTS_MANAGE_OWN],
    [PERMISSIONS.CLIENTS_VIEW]: [PERMISSIONS.CLIENTS_MANAGE],
    [PERMISSIONS.WAITLIST_VIEW]: [PERMISSIONS.WAITLIST_MANAGE],
  };
  if (
    impliedBy[permission]?.some((strongerPermission) =>
      hasPermission(actor, strongerPermission, resource),
    )
  ) {
    return true;
  }

  return false;
}

export function canViewAppointment(
  actor: AuthorizationActor,
  resource: Required<
    Pick<PermissionResource, "businessId" | "locationId" | "workerId">
  >,
) {
  return (
    hasPermission(actor, PERMISSIONS.APPOINTMENTS_VIEW_ALL, resource) ||
    hasPermission(actor, PERMISSIONS.APPOINTMENTS_VIEW_OWN, resource) ||
    canManageAppointment(actor, resource)
  );
}

export function canManageAppointment(
  actor: AuthorizationActor,
  resource: Required<
    Pick<PermissionResource, "businessId" | "locationId" | "workerId">
  >,
) {
  return (
    hasPermission(actor, PERMISSIONS.APPOINTMENTS_MANAGE_ALL, resource) ||
    hasPermission(actor, PERMISSIONS.APPOINTMENTS_MANAGE_OWN, resource)
  );
}

export function canOverrideAppointmentConflicts(
  actor: AuthorizationActor,
  resource: Required<
    Pick<PermissionResource, "businessId" | "locationId" | "workerId">
  >,
) {
  return hasPermission(
    actor,
    PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS,
    resource,
  );
}

export function managedLocationIds(actor: AuthorizationActor) {
  if (actor.businessRole === "OWNER") return null;
  return actor.locationMemberships
    .filter((membership) => membership.role === "MANAGER")
    .map((membership) => membership.locationId);
}
