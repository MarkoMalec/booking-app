import { prisma } from "~/lib/prisma";

export async function getCurrentWorker(businessId: string, userId: string) {
  const worker = await prisma.worker.findFirst({
    where: {
      userId,
      businessId,
    },
    include: {
      user: true,
      appointments: true,
      services: true,
    },
  });

  console.log(worker);

  return {
    Id: worker?.user.id,
    Text: worker?.user.name,
    GroupId: worker?.services[0]?.id || null, // Assuming a worker is tied to at least one service
    Color: "#9e5fff", // You can customize this color for each worker
    Designation: "Worker", // Add a designation if needed
    appointments: worker?.appointments,
  };
}
