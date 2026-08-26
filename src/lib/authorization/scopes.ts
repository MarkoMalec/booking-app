import type { Prisma } from "@prisma/client";
import type { DashboardContext } from "~/lib/location/context";
import { hasPermission } from "./check";
import { PERMISSIONS } from "./permissions";

export function appointmentReadWhere(
  context: DashboardContext,
): Prisma.AppointmentWhereInput {
  const candidateLocations = context.activeLocation
    ? [context.activeLocation]
    : context.locations;
  const allAppointmentLocationIds = candidateLocations
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_VIEW_ALL, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    )
    .map((location) => location.id);
  const ownAppointmentLocationIds = candidateLocations
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_VIEW_OWN, {
        businessId: context.business.id,
        locationId: location.id,
        workerId: context.actor.workerId,
      }),
    )
    .map((location) => location.id);

  const filters: Prisma.AppointmentWhereInput[] = [];
  if (allAppointmentLocationIds.length) {
    filters.push({ locationId: { in: allAppointmentLocationIds } });
  }
  if (context.actor.workerId && ownAppointmentLocationIds.length) {
    filters.push({
      workerId: context.actor.workerId,
      locationId: { in: ownAppointmentLocationIds },
    });
  }
  return {
    businessId: context.business.id,
    ...(filters.length ? { OR: filters } : { id: "__no_access__" }),
  };
}

export function visibleWorkerWhere(
  context: DashboardContext,
): Prisma.WorkerWhereInput {
  const locations = context.activeLocation
    ? [context.activeLocation]
    : context.locations;
  const locationIds = locations
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.WORKERS_VIEW, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    )
    .map((location) => location.id);
  const eligibleLocations: Prisma.WorkerWhereInput[] = [];
  if (locationIds.length) {
    eligibleLocations.push(
      {
        locationAssignments: {
          some: {
            locationId: { in: locationIds },
            startsAt: { lte: new Date() },
            OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
          },
        },
      },
      {
        transfers: {
          some: {
            destinationLocationId: { in: locationIds },
            status: "APPROVED",
            endsAt: { gt: new Date() },
          },
        },
      },
    );
  }
  if (context.actor.workerId) {
    eligibleLocations.push({ id: context.actor.workerId });
  }
  return {
    businessId: context.business.id,
    status: "ACTIVE",
    OR: eligibleLocations.length ? eligibleLocations : [{ id: -1 }],
  };
}
