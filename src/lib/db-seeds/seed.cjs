const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function seed() {
  try {
    const business = await prisma.business.findUniqueOrThrow({
      where: { slug: "default" },
    });

    // Step 1: Create a new service
    const newService = await prisma.service.create({
      data: {
        name: "Obrve", // Replace with the name of the service you want to create
        businessId: business.id,
      },
    });

    console.log("Created Service:", newService);

    // Step 2: Assign the service to an existing worker
    const workerId = 1; // Replace with the ID of the worker you want to assign the service to
    const worker = await prisma.worker.findFirstOrThrow({
      where: { id: workerId, businessId: business.id },
    });
    const updatedWorker = await prisma.workerService.create({
      data: { workerId: worker.id, serviceId: newService.id },
    });

    console.log("Updated Worker with Assigned Service:", updatedWorker);
  } catch (error) {
    console.error("Error seeding data:", error);
  } finally {
    await prisma.$disconnect();
  }
}

seed();
