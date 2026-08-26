"use server";

import { prisma } from "~/lib/prisma";

export async function getAllCategories(businessId: string) {
  const services = await prisma.serviceCategory.findMany({
    where: { businessId },
    include: {
      services: {
        include: {
          workers: {
            include: {
              worker: {
                include: {
                  user: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return services.map((serviceCategory) => ({
    id: serviceCategory.id,
    name: serviceCategory.name,
    services: serviceCategory.services.map((service) => ({
      id: service.id,
      name: service.name,
      color: "#bbdc00",
      duration: service.duration,
      description: service.description,
      price: service.price,
      workers: service.workers.map((workerService) => {
        const worker = workerService.worker;
        const user = worker.user;

        return {
          id: worker.id,
          userId: worker.userId,
          name: user?.name || "Unknown",
          email: user?.email || null,
          image: user?.image || undefined,
          color: worker.color || "#000",
          bio: user.bio || null,
          customDuration: workerService.customDuration || service.duration, // Use worker-specific duration if available
        };
      }),
    })),
  }));
}

export async function getAllServices(
  businessId: string,
  locationId?: string,
  workerIds?: number[],
) {
  const services = await prisma.service.findMany({
    where: {
      businessId,
      ...(locationId
        ? { locations: { some: { locationId, enabled: true } } }
        : {}),
    },
    include: {
      workers: {
        where: workerIds ? { workerId: { in: workerIds } } : undefined,
        include: {
          worker: {
            include: {
              user: true,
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
    color: "#bbdc00",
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
        name: user?.name || "Unknown",
        email: user?.email || null,
        image: user?.image || undefined,
        color: worker.color || "#000",
        customDuration: workerService.customDuration || service.duration, // Koristi worker-specific duration ako nije null
      };
    }),
  }));
}
