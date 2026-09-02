import { PrismaClient } from "@prisma/client";

/**
 * Fixtures for the database-backed suite. These tests exist to exercise the
 * things a pure interval test cannot reach: the overlap trigger, the advisory
 * lock under real concurrency, and DST. They need a throwaway PostgreSQL, which
 * `scripts/test-database.sh` creates and destroys around them.
 */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

export function testClient(): PrismaClient {
  if (!TEST_DATABASE_URL) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Run this suite with `npm run test:db`.",
    );
  }
  return new PrismaClient({
    datasources: { db: { url: TEST_DATABASE_URL } },
    log: [],
  });
}

export type Fixture = {
  businessId: string;
  locationId: string;
  workerId: number;
  otherWorkerId: number;
  /** 120 minutes: 30 attended, 60 free for a međutermin, 30 attended. */
  hostServiceId: number;
  /** 45 minutes, no window -- the visit that fits inside one. */
  guestServiceId: number;
};

let sequence = 0;

/** A whole tenant with one location, two workers and two services. */
export async function seedTenant(
  database: PrismaClient,
  options: { slotIntervalMinutes?: number; timezone?: string } = {},
): Promise<Fixture> {
  sequence += 1;
  const tag = `t${sequence}-${Date.now()}`;

  const role = await database.role.upsert({
    where: { name: "WORKER" },
    create: { name: "WORKER" },
    update: {},
  });
  const business = await database.business.create({
    data: { slug: `business-${tag}` },
  });
  const location = await database.location.create({
    data: {
      businessId: business.id,
      slug: `location-${tag}`,
      name: "Test Location",
      timezone: options.timezone ?? "Europe/Zagreb",
    },
  });
  await database.locationSettings.create({
    data: {
      businessId: business.id,
      locationId: location.id,
      slotIntervalMinutes: options.slotIntervalMinutes ?? 5,
      minimumLeadMinutes: 0,
      bookingHorizonDays: 365,
    },
  });
  await database.locationOpeningHour.createMany({
    data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      locationId: location.id,
      dayOfWeek,
      opensAt: "08:00",
      closesAt: "22:00",
      isClosed: false,
    })),
  });

  const workerIds: number[] = [];
  for (const suffix of ["a", "b"]) {
    const user = await database.user.create({
      data: {
        name: `Worker ${suffix}`,
        email: `worker-${suffix}-${tag}@example.test`,
        roleId: role.id,
      },
    });
    const worker = await database.worker.create({
      data: { userId: user.id, businessId: business.id },
    });
    await database.workerLocationAssignment.create({
      data: {
        businessId: business.id,
        workerId: worker.id,
        locationId: location.id,
        kind: "HOME",
        startsAt: new Date("2000-01-01T00:00:00.000Z"),
      },
    });
    await database.workerShift.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        businessId: business.id,
        workerId: worker.id,
        locationId: location.id,
        dayOfWeek,
        startsAt: "08:00",
        endsAt: "22:00",
      })),
    });
    workerIds.push(worker.id);
  }

  const host = await database.service.create({
    data: {
      businessId: business.id,
      name: `Host ${tag}`,
      duration: 120,
      price: 90,
      unattendedOffsetMinutes: 30,
      unattendedDurationMinutes: 60,
    },
  });
  const guest = await database.service.create({
    data: {
      businessId: business.id,
      name: `Guest ${tag}`,
      duration: 45,
      price: 36,
    },
  });
  for (const service of [host, guest]) {
    await database.locationService.create({
      data: {
        businessId: business.id,
        locationId: location.id,
        serviceId: service.id,
        enabled: true,
      },
    });
    for (const workerId of workerIds) {
      await database.workerService.create({
        data: { workerId, serviceId: service.id },
      });
    }
  }

  return {
    businessId: business.id,
    locationId: location.id,
    workerId: workerIds[0]!,
    otherWorkerId: workerIds[1]!,
    hostServiceId: host.id,
    guestServiceId: guest.id,
  };
}

/** Direct insert, bypassing the scheduling engine so the trigger is the subject. */
export async function insertAppointment(
  database: PrismaClient,
  fixture: Fixture,
  input: {
    serviceId: number;
    startTime: Date;
    endTime: Date;
    unattendedStartsAt?: Date | null;
    unattendedEndsAt?: Date | null;
    workerId?: number;
    status?: "CONFIRMED" | "CANCELLED_SALON";
    name?: string;
  },
) {
  return database.appointment.create({
    data: {
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      workerId: input.workerId ?? fixture.workerId,
      serviceId: input.serviceId,
      startTime: input.startTime,
      endTime: input.endTime,
      unattendedStartsAt: input.unattendedStartsAt ?? null,
      unattendedEndsAt: input.unattendedEndsAt ?? null,
      name: input.name ?? "Test Client",
      phone: "0910000000",
      status: input.status ?? "CONFIRMED",
    },
  });
}

export function isOverlapRejection(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes("23P01") ||
      error.message.includes("overlaps a blocking"))
  );
}
