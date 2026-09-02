import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { applyUnattendedWindowToFutureAppointments } from "../../src/lib/scheduling/unattendedBackfill.ts";
import {
  generatePublicSlots,
  resolveRequestedSlot,
  SchedulingError,
} from "../../src/lib/scheduling/slotGenerator.ts";
import {
  insertAppointment,
  isOverlapRejection,
  seedTenant,
  testClient,
  type Fixture,
} from "./harness.ts";

/**
 * The paths a pure test cannot reach: the backfill statement, the advisory lock
 * under real concurrency, and a day that is not 24 hours long.
 */
let database: PrismaClient;

const ZAGREB = "Europe/Zagreb";
/** Winter, so local time is UTC+1. */
const utc = (day: string, time: string) =>
  new Date(`2027-02-${day}T${time}:00.000Z`);
const localTime = (value: Date | string) =>
  formatInTimeZone(new Date(value), ZAGREB, "HH:mm");

before(() => {
  database = testClient();
});

after(async () => {
  await database.$disconnect();
});

async function host(
  fixture: Fixture,
  startTime: Date,
  options: { withWindow?: boolean; minutes?: number } = {},
) {
  const minutes = options.minutes ?? 120;
  return insertAppointment(database, fixture, {
    serviceId: fixture.hostServiceId,
    startTime,
    endTime: new Date(startTime.getTime() + minutes * 60_000),
    unattendedStartsAt:
      options.withWindow === false
        ? null
        : new Date(startTime.getTime() + 30 * 60_000),
    unattendedEndsAt:
      options.withWindow === false
        ? null
        : new Date(startTime.getTime() + 90 * 60_000),
    name: "Host",
  });
}

void test("the backfill snapshots future appointments and leaves the past alone", async () => {
  const fixture = await seedTenant(database);
  const past = await insertAppointment(database, fixture, {
    serviceId: fixture.hostServiceId,
    startTime: new Date("2020-05-05T09:00:00.000Z"),
    endTime: new Date("2020-05-05T11:00:00.000Z"),
    name: "Already happened",
  });
  const future = await host(fixture, utc("05", "09:00"), {
    withWindow: false,
  });

  const updated = await applyUnattendedWindowToFutureAppointments(database, {
    businessId: fixture.businessId,
    serviceId: fixture.hostServiceId,
    offsetMinutes: 30,
    durationMinutes: 60,
  });
  assert.equal(updated, 1);

  const [reloadedPast, reloadedFuture] = await Promise.all([
    database.appointment.findUniqueOrThrow({ where: { id: past.id } }),
    database.appointment.findUniqueOrThrow({ where: { id: future.id } }),
  ]);
  assert.equal(reloadedPast.unattendedStartsAt, null);
  assert.deepEqual(reloadedFuture.unattendedStartsAt, utc("05", "09:30"));
  assert.deepEqual(reloadedFuture.unattendedEndsAt, utc("05", "10:30"));
});

void test("the backfill clears a window from an appointment too short to hold it", async () => {
  const fixture = await seedTenant(database);
  // A worker whose own duration is 70 minutes: 30 + 60 leaves no return.
  const short = await host(fixture, utc("06", "09:00"), {
    withWindow: false,
    minutes: 70,
  });

  await applyUnattendedWindowToFutureAppointments(database, {
    businessId: fixture.businessId,
    serviceId: fixture.hostServiceId,
    offsetMinutes: 30,
    durationMinutes: 60,
  });

  const reloaded = await database.appointment.findUniqueOrThrow({
    where: { id: short.id },
  });
  assert.equal(reloaded.unattendedStartsAt, null);
  assert.equal(reloaded.unattendedEndsAt, null);
});

void test("a backfill that would strand a booked međutermin rolls back", async () => {
  const fixture = await seedTenant(database);
  await host(fixture, utc("07", "09:00"));
  const guest = await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: utc("07", "09:35"),
    endTime: utc("07", "10:20"),
    name: "Guest in the window",
  });

  await assert.rejects(
    () =>
      database.$transaction(async (transaction) => {
        await transaction.service.update({
          where: { id: fixture.hostServiceId },
          data: { unattendedDurationMinutes: 20 },
        });
        await applyUnattendedWindowToFutureAppointments(transaction, {
          businessId: fixture.businessId,
          serviceId: fixture.hostServiceId,
          offsetMinutes: 30,
          durationMinutes: 20,
        });
      }),
    isOverlapRejection,
  );

  // Both the service edit and the snapshots must be untouched.
  const [service, reloadedGuest] = await Promise.all([
    database.service.findUniqueOrThrow({ where: { id: fixture.hostServiceId } }),
    database.appointment.findUniqueOrThrow({ where: { id: guest.id } }),
  ]);
  assert.equal(service.unattendedDurationMinutes, 60);
  assert.equal(reloadedGuest.startTime.toISOString(), utc("07", "09:35").toISOString());
});

void test("two clients racing the same međutermin slot: exactly one wins", async () => {
  const fixture = await seedTenant(database);
  await host(fixture, utc("08", "09:00"));
  const start = utc("08", "09:35");

  const book = (name: string) =>
    database.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${fixture.workerId}::integer)`;
      const resolved = await resolveRequestedSlot({
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        workerId: fixture.workerId,
        serviceId: fixture.guestServiceId,
        startTime: start,
        ignoreBookingWindow: true,
        database: transaction,
      });
      return transaction.appointment.create({
        data: {
          businessId: fixture.businessId,
          locationId: fixture.locationId,
          workerId: fixture.workerId,
          serviceId: fixture.guestServiceId,
          startTime: resolved.startTime,
          endTime: resolved.endTime,
          unattendedStartsAt: resolved.unattendedStartsAt,
          unattendedEndsAt: resolved.unattendedEndsAt,
          name,
          phone: "0910000000",
          status: "CONFIRMED",
        },
      });
    });

  const outcomes = await Promise.allSettled([book("First"), book("Second")]);
  const won = outcomes.filter((outcome) => outcome.status === "fulfilled");
  assert.equal(won.length, 1, "exactly one booking may take the window");

  const stored = await database.appointment.count({
    where: {
      workerId: fixture.workerId,
      serviceId: fixture.guestServiceId,
      status: "CONFIRMED",
    },
  });
  assert.equal(stored, 1);
});

void test("shortening the host so the window disappears is refused", async () => {
  const fixture = await seedTenant(database);
  const booked = await host(fixture, utc("09", "09:00"));
  await insertAppointment(database, fixture, {
    serviceId: fixture.guestServiceId,
    startTime: utc("09", "09:35"),
    endTime: utc("09", "10:20"),
    name: "Guest in the window",
  });

  await assert.rejects(
    () =>
      resolveRequestedSlot({
        businessId: fixture.businessId,
        locationId: fixture.locationId,
        workerId: fixture.workerId,
        serviceId: fixture.hostServiceId,
        startTime: utc("09", "09:00"),
        // 60 minutes leaves no room for the window, so the whole visit blocks
        // and the visit already inside it becomes a conflict.
        endTime: utc("09", "10:00"),
        excludeAppointmentId: booked.id,
        ignoreBookingWindow: true,
        database,
      }),
    (error: unknown) =>
      error instanceof SchedulingError && error.code === "NOT_AVAILABLE",
  );
});

void test("the engine offers the window through a real database", async () => {
  const fixture = await seedTenant(database);
  await host(fixture, utc("10", "09:00"));

  const slots = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: "2027-02-10",
    ignoreBookingWindow: true,
    database,
  });
  const starts = slots.map((slot) => localTime(slot.startTime));

  // Host occupies 10:00-10:30 and 11:30-12:00 local, padded by the 5 minute
  // razmak, so the first fillable start is 10:35 and the last is 10:40.
  assert.ok(starts.includes("10:35"), `expected 10:35 in ${starts.join(" ")}`);
  assert.ok(starts.includes("10:40"), `expected 10:40 in ${starts.join(" ")}`);
  assert.ok(!starts.includes("10:45"), "10:45 would run into the return");
});

void test("a window on the spring-forward day resolves to the right local times", async () => {
  const fixture = await seedTenant(database);
  // 2027-03-28 is 23 hours long in Zagreb: 02:00 local jumps to 03:00.
  const start = new Date("2027-03-28T08:00:00.000Z"); // 10:00 local, after the jump
  await insertAppointment(database, fixture, {
    serviceId: fixture.hostServiceId,
    startTime: start,
    endTime: new Date(start.getTime() + 120 * 60_000),
    unattendedStartsAt: new Date(start.getTime() + 30 * 60_000),
    unattendedEndsAt: new Date(start.getTime() + 90 * 60_000),
    name: "Host across DST",
  });

  const slots = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: "2027-03-28",
    ignoreBookingWindow: true,
    database,
  });
  const starts = slots.map((slot) => localTime(slot.startTime));

  assert.ok(starts.includes("10:35"), `expected 10:35 in ${starts.join(" ")}`);
  assert.ok(starts.includes("10:40"), `expected 10:40 in ${starts.join(" ")}`);
  assert.ok(!starts.includes("10:45"), "10:45 would run into the return");
});

void test("a window on the autumn fall-back day resolves to the right local times", async () => {
  const fixture = await seedTenant(database);
  // 2027-10-31 is 25 hours long in Zagreb: 03:00 local repeats.
  const start = new Date("2027-10-31T09:00:00.000Z"); // 10:00 local, after the jump
  await insertAppointment(database, fixture, {
    serviceId: fixture.hostServiceId,
    startTime: start,
    endTime: new Date(start.getTime() + 120 * 60_000),
    unattendedStartsAt: new Date(start.getTime() + 30 * 60_000),
    unattendedEndsAt: new Date(start.getTime() + 90 * 60_000),
    name: "Host across DST",
  });

  const slots = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: "2027-10-31",
    ignoreBookingWindow: true,
    database,
  });
  const starts = slots.map((slot) => localTime(slot.startTime));

  assert.ok(starts.includes("10:35"), `expected 10:35 in ${starts.join(" ")}`);
  assert.ok(!starts.includes("10:45"), "10:45 would run into the return");
});

void test("cancelling the host frees the whole range again", async () => {
  const fixture = await seedTenant(database);
  const booked = await host(fixture, utc("11", "09:00"));
  await database.appointment.update({
    where: { id: booked.id },
    data: { status: "CANCELLED_SALON" },
  });

  const slots = await generatePublicSlots({
    businessId: fixture.businessId,
    locationId: fixture.locationId,
    workerId: fixture.workerId,
    serviceIds: [fixture.guestServiceId],
    date: "2027-02-11",
    ignoreBookingWindow: true,
    database,
  });
  const starts = slots.map((slot) => localTime(slot.startTime));

  assert.ok(starts.includes("10:00"), "the host's own start is free again");
  assert.ok(starts.includes("11:00"), "so is the middle of its old range");
});
