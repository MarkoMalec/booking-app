import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";

/** Strict worker-card DTO. Never return a Prisma User record from here. */
export async function getAllWorkers(where: Prisma.WorkerWhereInput) {
  const now = new Date();
  const workers = await prisma.worker.findMany({
    relationLoadStrategy: "join",
    where,
    orderBy: { user: { name: "asc" } },
    select: {
      id: true,
      color: true,
      user: { select: { id: true, name: true, email: true, image: true } },
      _count: {
        select: {
          services: true,
          shifts: {
            where: {
              OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
            },
          },
        },
      },
      locationAssignments: {
        where: {
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
        select: {
          kind: true,
          location: { select: { id: true, name: true } },
        },
      },
    },
  });

  return workers.map((worker) => ({
    id: worker.id,
    user: { id: worker.user.id, email: worker.user.email },
    name: worker.user.name,
    image: worker.user.image,
    serviceCount: worker._count.services,
    shiftCount: worker._count.shifts,
    color: worker.color,
    locations: worker.locationAssignments.map((assignment) => ({
      id: assignment.location.id,
      name: assignment.location.name,
      kind: assignment.kind,
    })),
    Designation: "Worker" as const,
  }));
}

export async function getSchedulerWorkers(where: Prisma.WorkerWhereInput) {
  const workers = await prisma.worker.findMany({
    relationLoadStrategy: "join",
    where,
    orderBy: { user: { name: "asc" } },
    select: {
      id: true,
      color: true,
      user: { select: { name: true, image: true } },
    },
  });

  return workers.map((worker) => ({
    id: worker.id,
    name: worker.user.name,
    image: worker.user.image,
    color: worker.color,
  }));
}

export type WorkerListItem = Awaited<ReturnType<typeof getAllWorkers>>[number];
