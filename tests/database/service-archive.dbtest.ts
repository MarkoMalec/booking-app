import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import type { PrismaClient } from "@prisma/client";
import {
  generatePublicSlots,
  resolveRequestedSlot,
  SchedulingError,
} from "../../src/lib/scheduling/slotGenerator.ts";
import {
  insertAppointment,
  seedTenant,
  testClient,
  type Fixture,
} from "./harness.ts";

/**
 * Retiring a service must take it off the board for anything new while leaving
 * every visit already booked on it exactly as it was. These run against a real
 * database because the guarantee lives in the queries -- what the slot engine
 * joins, and what the RESTRICT foreign key refuses to let go.
 */
let database: PrismaClient;

const DATE = "2027-02-10";
const at = (time: string) => new Date(`2027-02-10T${time}:00.000Z`);
const plusMinutes = (start: Date, minutes: number) =>
  new Date(start.getTime() + minutes * 60_000);

before(() => {
  database = testClient();
});

after(async () => {
  await database.$disconnect();
});

const archive = (fixture: Fixture, serviceId: number) =>
  database.service.update({
    where: { id: serviceId },
    data: { archivedAt: new Date() },
  });

void test("an archived service is no longer offered to book", async () => {
  const fixture = await seedTenant(database);
  const before = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: DATE,
    ignoreBookingWindow: true,
    database,
  });
  assert.ok(before.length > 0, "bookable before it is retired");

  await archive(fixture, fixture.guestServiceId);

  const after = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: DATE,
    ignoreBookingWindow: true,
    database,
  });
  assert.equal(after.length, 0, "nothing new can be booked onto it");
});

void test("booking a new visit onto an archived service is refused", async () => {
  const fixture = await seedTenant(database);
  await archive(fixture, fixture.guestServiceId);

  await assert.rejects(
    resolveRequestedSlot({
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      workerId: fixture.workerId,
      serviceId: fixture.guestServiceId,
      startTime: at("09:00"),
      ignoreBookingWindow: true,
      database,
    }),
    (error: unknown) =>
      error instanceof SchedulingError &&
      (error.code === "NOT_QUALIFIED" || error.code === "NOT_AVAILABLE"),
  );
});

void test("a visit already on an archived service can still be rescheduled", async () => {
  const fixture = await seedTenant(database);
  const booked = await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("09:00"),
    endTime: at("09:45"),
  });
  await archive(fixture, fixture.guestServiceId);

  // Archiving means "nothing new books this", not "what is booked is frozen".
  const resolved = await resolveRequestedSlot({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceId: fixture.guestServiceId,
    startTime: at("11:00"),
    excludeAppointmentId: booked.id,
    ignoreBookingWindow: true,
    allowArchivedService: true,
    database,
  });
  assert.equal(new Date(resolved.startTime).getTime(), at("11:00").getTime());
  assert.equal(resolved.duration, 45, "it keeps its own length, not another's");
});

void test("archiving rewrites nothing an appointment already holds", async () => {
  const fixture = await seedTenant(database);
  const start = new Date("2020-02-10T09:00:00.000Z");
  const visit = await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: start,
    endTime: plusMinutes(start, 45),
  });
  await database.appointment.update({
    where: { id: visit.id },
    data: { price: 21.5 },
  });

  await archive(fixture, fixture.guestServiceId);

  const after = await database.appointment.findUniqueOrThrow({
    where: { id: visit.id },
    select: {
      serviceId: true,
      price: true,
      startTime: true,
      endTime: true,
      service: { select: { name: true, duration: true, price: true } },
    },
  });
  assert.equal(
    after.serviceId,
    fixture.guestServiceId,
    "still its own service",
  );
  assert.equal(after.price, 21.5, "still the price it was sold at");
  assert.equal(after.service.duration, 45, "still the length it took");
  assert.equal(after.startTime.getTime(), start.getTime());
  assert.ok(after.service.name.startsWith("Guest "), "still its own name");
});

void test("the worker keeps the qualification the visit was booked under", async () => {
  const fixture = await seedTenant(database);
  await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("09:00"),
    endTime: at("09:45"),
  });
  await archive(fixture, fixture.guestServiceId);

  // Nothing is deleted, so no worker link has to be invented to keep the
  // scheduler able to place the visit.
  assert.equal(
    await database.workerService.count({
      where: { workerId: fixture.workerId, serviceId: fixture.guestServiceId },
    }),
    1,
  );
});

void test("restoring puts the service straight back on the board", async () => {
  const fixture = await seedTenant(database);
  await archive(fixture, fixture.guestServiceId);
  await database.service.update({
    where: { id: fixture.guestServiceId },
    data: { archivedAt: null },
  });

  const slots = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: DATE,
    ignoreBookingWindow: true,
    database,
  });
  assert.ok(slots.length > 0, "bookable again with no further repair");
});

void test("archiving one tenant's service leaves another's alone", async () => {
  const mine = await seedTenant(database);
  const theirs = await seedTenant(database);
  await archive(mine, mine.guestServiceId);

  const slots = await generatePublicSlots({
    businessId: theirs.businessId,
    locationId: theirs.locationId,
    workerId: theirs.workerId,
    serviceIds: [theirs.guestServiceId],
    date: DATE,
    ignoreBookingWindow: true,
    database,
  });
  assert.ok(slots.length > 0);
});
