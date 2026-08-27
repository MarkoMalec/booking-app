import { cache } from "react";
import type {
  BusinessRole,
  LocationRole,
  MembershipStatus,
  PermissionEffect,
  PermissionScope,
} from "@prisma/client";
import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";

export type ActorLocationMembership = {
  locationId: string;
  role: LocationRole;
  status: MembershipStatus;
};

export type ActorPermissionOverride = {
  locationId: string | null;
  permission: string;
  scope: PermissionScope;
  effect: PermissionEffect;
};

export type AuthorizationActor = {
  userId: string;
  businessId: string;
  membershipId: string;
  businessRole: BusinessRole;
  membershipStatus: MembershipStatus;
  locationMemberships: ActorLocationMembership[];
  permissionOverrides: ActorPermissionOverride[];
  workerId: number | null;
  workerLocationIds: string[];
};

export const getAuthorizationActor = cache(
  async (): Promise<AuthorizationActor | null> => {
    const session = await auth();
    if (!session?.user?.id) return null;

    const membership = await prisma.businessMembership.findFirst({
      relationLoadStrategy: "join",
      where: {
        userId: session.user.id,
        status: "ACTIVE",
        ...(session.user.businessId
          ? { businessId: session.user.businessId }
          : {}),
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        businessId: true,
        businessRole: true,
        status: true,
        role: { select: { name: true } },
        locationMemberships: {
          where: { status: "ACTIVE", location: { status: "ACTIVE" } },
          select: { locationId: true, role: true, status: true },
        },
        permissionOverrides: {
          select: {
            locationId: true,
            permission: true,
            scope: true,
            effect: true,
          },
        },
        user: {
          select: {
            workerProfile: {
              select: {
                id: true,
                businessId: true,
                status: true,
                locationAssignments: {
                  where: {
                    startsAt: { lte: new Date() },
                    OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
                    location: { status: "ACTIVE" },
                  },
                  select: { locationId: true },
                },
                transfers: {
                  where: {
                    status: "APPROVED",
                    startsAt: { lte: new Date() },
                    endsAt: { gt: new Date() },
                    destinationLocation: { status: "ACTIVE" },
                  },
                  select: { destinationLocationId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!membership) return null;
    const worker = membership.user.workerProfile;
    const activeWorker =
      worker?.businessId === membership.businessId && worker.status === "ACTIVE"
        ? worker
        : null;
    if (!["ADMIN", "WORKER"].includes(membership.role.name) && !activeWorker) {
      return null;
    }

    return {
      userId: session.user.id,
      businessId: membership.businessId,
      membershipId: membership.id,
      businessRole: membership.businessRole,
      membershipStatus: membership.status,
      locationMemberships: membership.locationMemberships,
      permissionOverrides: membership.permissionOverrides,
      workerId: activeWorker?.id ?? null,
      workerLocationIds: [
        ...new Set(
          activeWorker?.locationAssignments.map(
            (assignment) => assignment.locationId,
          ) ?? [],
        ),
        ...new Set(
          activeWorker?.transfers.map(
            (transfer) => transfer.destinationLocationId,
          ) ?? [],
        ),
      ],
    };
  },
);
