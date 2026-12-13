import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";
import type {
  DashboardContext,
  DashboardLocation,
} from "~/lib/location/context";

function workerUserWhere(
  businessId: string,
  userId: string,
  locationId?: string,
): Prisma.UserWhereInput {
  const now = new Date();
  return {
    id: userId,
    workerProfile: {
      businessId,
      status: "ACTIVE",
      ...(locationId
        ? {
            OR: [
              {
                locationAssignments: {
                  some: {
                    locationId,
                    startsAt: { lte: now },
                    OR: [{ endsAt: null }, { endsAt: { gt: now } }],
                  },
                },
              },
              {
                transfers: {
                  some: {
                    destinationLocationId: locationId,
                    status: "APPROVED",
                    startsAt: { lte: now },
                    endsAt: { gt: now },
                  },
                },
              },
            ],
          }
        : {}),
    },
    memberships: { some: { businessId, status: "ACTIVE" } },
  };
}

const membershipSelect = (businessId: string) => ({
  where: { businessId, status: "ACTIVE" as const },
  take: 1,
  select: {
    businessRole: true,
    locationMemberships: {
      where: { status: "ACTIVE" as const },
      select: { locationId: true, role: true },
    },
  },
});

export const getWorkerSummary = cache(
  (businessId: string, userId: string, locationId?: string) =>
    prisma.user.findFirst({
      relationLoadStrategy: "join",
      where: workerUserWhere(businessId, userId, locationId),
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        bio: true,
        image: true,
        memberships: membershipSelect(businessId),
        workerProfile: { select: { id: true, color: true } },
      },
    }),
);

export const getWorkerOverview = cache(
  (businessId: string, userId: string, locationId?: string) => {
    const now = new Date();
    return prisma.user.findFirst({
      relationLoadStrategy: "join",
      where: workerUserWhere(businessId, userId, locationId),
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        bio: true,
        workerProfile: {
          select: {
            id: true,
            _count: {
              select: {
                services: true,
                shifts: { where: locationId ? { locationId } : undefined },
              },
            },
            locationAssignments: {
              where: {
                startsAt: { lte: now },
                OR: [{ endsAt: null }, { endsAt: { gt: now } }],
              },
              orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
              select: {
                id: true,
                locationId: true,
                kind: true,
                location: { select: { name: true } },
              },
            },
            appointments: {
              where: {
                startTime: { gte: now },
                ...(locationId ? { locationId } : {}),
              },
              orderBy: { startTime: "asc" },
              take: 5,
              select: {
                id: true,
                name: true,
                startTime: true,
                locationId: true,
                service: { select: { name: true } },
              },
            },
          },
        },
      },
    });
  },
);

export const getWorkerSchedule = cache(
  (businessId: string, userId: string, locationId: string) => {
    const historyStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));
    return prisma.user.findFirst({
      relationLoadStrategy: "join",
      where: workerUserWhere(businessId, userId, locationId),
      select: {
        name: true,
        workerProfile: {
          select: {
            id: true,
            shifts: {
              where: { locationId },
              orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
              select: {
                dayOfWeek: true,
                startsAt: true,
                endsAt: true,
                shiftPresetId: true,
                effectiveFrom: true,
                effectiveTo: true,
                recurrenceKind: true,
                recurrenceInterval: true,
                recurrenceAnchor: true,
              },
            },
            breaks: {
              where: { locationId, workerShiftId: null },
              orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
              select: {
                dayOfWeek: true,
                startsAt: true,
                endsAt: true,
                label: true,
              },
            },
            scheduleExceptions: {
              where: { locationId, endsAt: { gte: historyStart } },
              orderBy: { startsAt: "asc" },
              select: {
                type: true,
                startsAt: true,
                endsAt: true,
                reason: true,
              },
            },
          },
        },
      },
    });
  },
);

export const getWorkerServiceAssignments = cache(
  (businessId: string, userId: string, locationId: string) =>
    prisma.user.findFirst({
      relationLoadStrategy: "join",
      where: workerUserWhere(businessId, userId, locationId),
      select: {
        workerProfile: {
          select: {
            id: true,
            services: {
              select: {
                serviceId: true,
                customDuration: true,
                customPrice: true,
                locationSettings: {
                  where: { businessId, locationId },
                  select: { slotIntervalMinutes: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    }),
);

/**
 * The location a worker tab edits. A chosen location is used as is; in
 * "Sve lokacije" it is one of the worker's own: `?lokacija=` or the primary.
 * `choices` lists the worker's locations only in "Sve lokacije".
 */
export const resolveWorkerTabLocation = cache(
  async (
    context: DashboardContext,
    userId: string,
    requestedSlug?: string,
  ): Promise<{
    location: DashboardLocation | null;
    choices: DashboardLocation[];
  }> => {
    if (context.activeLocation)
      return { location: context.activeLocation, choices: [] };
    const now = new Date();
    const assignments = await prisma.workerLocationAssignment.findMany({
      where: {
        businessId: context.business.id,
        worker: { userId },
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
      orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
      select: { locationId: true },
    });
    const choices = context.locations.filter((location) =>
      assignments.some((entry) => entry.locationId === location.id),
    );
    // Primary assignment first, so it is the default.
    choices.sort(
      (a, b) =>
        assignments.findIndex((entry) => entry.locationId === a.id) -
        assignments.findIndex((entry) => entry.locationId === b.id),
    );
    return {
      location:
        choices.find((location) => location.slug === requestedSlug) ??
        choices[0] ??
        null,
      choices,
    };
  },
);
