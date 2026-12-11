import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";

export async function getAllServices(
  businessId: string,
  locationId?: string,
  workerIds?: number[],
  workerWhere?: Prisma.WorkerWhereInput,
) {
  const services = await prisma.service.findMany({
    relationLoadStrategy: "join",
    where: {
      businessId,
      archivedAt: null,
      ...(locationId
        ? { locations: { some: { locationId, enabled: true } } }
        : {}),
    },
    include: {
      workers: {
        where:
          workerIds || workerWhere
            ? {
                ...(workerIds ? { workerId: { in: workerIds } } : {}),
                ...(workerWhere ? { worker: workerWhere } : {}),
              }
            : undefined,
        select: {
          customDuration: true,
          worker: {
            select: {
              id: true,
              userId: true,
              color: true,
              user: {
                select: {
                  name: true,
                  email: true,
                  image: true,
                },
              },
            },
          },
        },
      },
      category: true,
      locations: locationId
        ? {
            where: { locationId },
            select: { priceOverride: true, durationOverride: true },
          }
        : false,
    },
  });

  return services.map((service) => ({
    id: service.id,
    name: service.name,
    color: service.color,
    duration:
      ("locations" in service && service.locations[0]?.durationOverride) ??
      service.duration,
    description: service.description,
    price:
      ("locations" in service && service.locations[0]?.priceOverride) ??
      service.price,
    categoryId: service.categoryId,
    workers: service.workers.map((workerService) => {
      const worker = workerService.worker;
      const user = worker.user;

      return {
        id: worker.id,
        userId: worker.userId,
        name: user.name ?? "Unknown",
        email: user.email,
        image: user.image ?? undefined,
        color: worker.color ?? "#000",
        customDuration: workerService.customDuration ?? service.duration,
      };
    }),
  }));
}
