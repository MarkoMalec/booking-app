import { prisma } from "~/lib/prisma";

export async function getServiceById(businessId: string, id: number) {
  const service = await prisma.service.findFirst({
    where: {
      id,
      businessId,
    },
  });

  return service;
}
