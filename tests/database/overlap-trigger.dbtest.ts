import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import type { PrismaClient } from "@prisma/client";
import {
  insertAppointment,
  isOverlapRejection,
  seedTenant,
  testClient,
  type Fixture,
} from "./harness.ts";

/**
 * The overlap trigger is the last line of defence: everything above it can be
 * bypassed, and a "međutermin" shares another appointment's range on purpose, so
 * plain range overlap is no longer the right question. These tests exist because
 * nothing else proves the trigger still says no when it must.
 */
let database: PrismaClient;

/** A Friday well clear of any DST boundary. */
const at = (time: string) => new Date(`2027-03-05T${time}:00.000Z`);

before(() => {
  database = testClient();
});

after(async () => {
  await database.$disconnect();
});

/** Each test gets its own tenant so nothing leaks between them. */
async function tenant(): Promise<Fixture> {
  return seedTenant(database);
}

/** 120 minutes from `startTime`, free for its worker between +30 and +90. */
async function host(fixture: Fixture, startTime = at("09:00")) {
  return insertAppointment(database, fixture, {
    serviceId: fixture.hostServiceId,
    startTime,
    endTime: new Date(startTime.getTime() + 120 * 60_000),
    unattendedStartsAt: new Date(startTime.getTime() + 30 * 60_000),
    unattendedEndsAt: new Date(startTime.getTime() + 90 * 60_000),
    name: "Host",
  });
}

void test("a visit inside the free window is accepted", async () => {
  const fixture = await tenant();
  await host(fixture, at("09:00"));
  const guest = await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("09:35"),
    endTime: at("10:20"),
    name: "Guest",
  });
  assert.ok(guest.id);
});

void test("a visit overlapping the opening work is rejected", async () => {
  const fixture = await tenant();
  await host(fixture, at("09:00"));
  await assert.rejects(
    () =>
      insertAppointment(database, fixture, {
        serviceId: fixture.guestServiceId,
        startTime: at("09:20"),
        endTime: at("10:05"),
        name: "Too early",
      }),
    isOverlapRejection,
  );
});

void test("a visit overlapping the closing work is rejected", async () => {
  const fixture = await tenant();
  await host(fixture, at("09:00"));
  await assert.rejects(
    () =>
      insertAppointment(database, fixture, {
        serviceId: fixture.guestServiceId,
        startTime: at("10:15"),
        endTime: at("11:00"),
        name: "Runs into the return",
      }),
    isOverlapRejection,
  );
});

void test("two appointments without windows still collide", async () => {
  const fixture = await tenant();
  await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("18:00"),
    endTime: at("18:45"),
    name: "First",
  });
  await assert.rejects(
    () =>
      insertAppointment(database, fixture, {
        serviceId: fixture.guestServiceId,
        startTime: at("18:30"),
        endTime: at("19:15"),
        name: "Second",
      }),
    isOverlapRejection,
  );
});

void test("shrinking a window that holds a visit is rejected", async () => {
  const fixture = await tenant();
  const booked = await host(fixture, at("09:00"));
  await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("09:35"),
    endTime: at("10:20"),
    name: "Guest in the window",
  });
  await assert.rejects(
    () =>
      database.appointment.update({
        where: { id: booked.id },
        // The worker would now return at 09:50, on top of the booked visit.
        data: { unattendedEndsAt: at("09:50") },
      }),
    isOverlapRejection,
  );
});

void test("removing a window that holds a visit is rejected", async () => {
  const fixture = await tenant();
  const booked = await host(fixture, at("09:00"));
  await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("09:35"),
    endTime: at("10:20"),
    name: "Guest in the window",
  });
  await assert.rejects(
    () =>
      database.appointment.update({
        where: { id: booked.id },
        data: { unattendedStartsAt: null, unattendedEndsAt: null },
      }),
    isOverlapRejection,
  );
});

void test("a cancelled appointment blocks nothing", async () => {
  const fixture = await tenant();
  await insertAppointment(database, fixture, {
    serviceId: fixture.hostServiceId,
    startTime: at("03:00"),
    endTime: at("05:00"),
    status: "CANCELLED_SALON",
    name: "Cancelled host",
  });
  const guest = await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("03:10"),
    endTime: at("03:55"),
    name: "Guest over a cancellation",
  });
  assert.ok(guest.id);
});

void test("an authorized override still bypasses the guard", async () => {
  const fixture = await tenant();
  await host(fixture, at("09:00"));
  const created = await database.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT set_config('app.allow_appointment_overlap', 'on', true)`;
    return transaction.appointment.create({
      data: {
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        workerId: fixture.workerId,
        serviceId: fixture.guestServiceId,
        startTime: at("09:10"),
        endTime: at("09:55"),
        name: "Deliberate overlap",
        phone: "0910000000",
        status: "CONFIRMED",
      },
    });
  });
  assert.ok(created.id);
});

void test("the same window on another worker is independent", async () => {
  const fixture = await tenant();
  await host(fixture, at("09:00"));
  const other = await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: at("09:00"),
    endTime: at("09:45"),
    workerId: fixture.otherWorkerId,
    name: "Different worker",
  });
  assert.ok(other.id);
});
