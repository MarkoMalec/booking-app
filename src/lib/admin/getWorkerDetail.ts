import { cache } from "react";
import { prisma } from "~/lib/prisma";

export const getWorkerDetail = cache(
  (businessId: string, userId: string, locationId?: string) =>
    prisma.user.findFirst({
      where: {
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
                        startsAt: { lte: new Date() },
                        OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
                      },
                    },
                  },
                  {
                    transfers: {
                      some: {
                        destinationLocationId: locationId,
                        status: "APPROVED",
                        endsAt: { gt: new Date() },
                      },
                    },
                  },
                ],
              }
            : {}),
        },
        memberships: { some: { businessId, status: "ACTIVE" } },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        bio: true,
        image: true,
        memberships: {
          where: { businessId, status: "ACTIVE" },
          take: 1,
          select: {
            businessRole: true,
            locationMemberships: {
              where: { status: "ACTIVE" },
              select: { locationId: true, role: true },
            },
          },
        },
        workerProfile: {
          select: {
            id: true,
            color: true,
            locationAssignments: {
              where: {
                startsAt: { lte: new Date() },
                OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
              },
              orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
              select: {
                id: true,
                locationId: true,
                kind: true,
                location: { select: { name: true } },
              },
            },
            services: {
              select: {
                serviceId: true,
                customDuration: true,
                customPrice: true,
              },
            },
            shifts: {
              where: locationId ? { locationId } : undefined,
              orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
            },
            breaks: {
              where: {
                ...(locationId ? { locationId } : {}),
                workerShiftId: null,
              },
              orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
            },
            scheduleExceptions: {
              where: locationId ? { locationId } : undefined,
              orderBy: { startsAt: "asc" },
            },
            appointments: {
              where: {
                startTime: { gte: new Date() },
                ...(locationId ? { locationId } : {}),
              },
              orderBy: { startTime: "asc" },
              take: 5,
              select: {
                id: true,
                name: true,
                startTime: true,
                endTime: true,
                status: true,
                locationId: true,
                service: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
);
