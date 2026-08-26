"use server";

import { prisma } from "~/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function getAllWorkers(where: Prisma.WorkerWhereInput) {
  const workers = await prisma.worker.findMany({
    where,
    include: {
      services: {
        include: {
          service: true,
        },
      },
      user: true,
      shifts: true,
      locationAssignments: {
        include: { location: { select: { id: true, name: true } } },
      },
    },
  });

  return workers.map((worker) => ({
    id: worker.id,
    user: worker.user,
    name: worker.user.name,
    image: worker.user.image,
    groupId: worker.services || null,
    services: worker.services,
    serviceCount: worker.services.length,
    shiftCount: worker.shifts.length,
    color: worker.color,
    locations: worker.locationAssignments.map((assignment) => ({
      id: assignment.location.id,
      name: assignment.location.name,
      kind: assignment.kind,
    })),
    Designation: "Worker",
  }));
}

export type WorkerListItem = Awaited<ReturnType<typeof getAllWorkers>>[number];
