import assert from "node:assert/strict";
import test from "node:test";
import {
  summarizeClientReliability,
  type ReliabilityAppointment,
} from "../../src/lib/clients/reliability.js";

const NOW = new Date("2026-09-03T12:00:00.000Z");

function visit(
  overrides: Partial<ReliabilityAppointment> & { status: string },
): ReliabilityAppointment {
  return {
    startTime: new Date("2026-08-01T09:00:00.000Z"),
    endTime: new Date("2026-08-01T10:00:00.000Z"),
    workerId: 1,
    workerName: "Ana",
    serviceId: 10,
    serviceName: "Manikura",
    locationId: "loc-1",
    locationName: "Centar",
    ...overrides,
  };
}

void test("a visit whose fate is not settled yet counts in neither half of the rate", () => {
  const summary = summarizeClientReliability(
    [
      visit({ status: "COMPLETED" }),
      // Booked for next week: no outcome, so it must not dilute the rate.
      visit({
        status: "CONFIRMED",
        startTime: new Date("2026-09-10T09:00:00.000Z"),
        endTime: new Date("2026-09-10T10:00:00.000Z"),
      }),
      // Under way right now.
      visit({
        status: "CONFIRMED",
        startTime: new Date("2026-09-03T11:30:00.000Z"),
        endTime: new Date("2026-09-03T12:30:00.000Z"),
      }),
      visit({ status: "NO_SHOW" }),
    ],
    NOW,
  );

  assert.equal(summary.resolved, 2);
  assert.equal(summary.completed, 1);
  assert.equal(summary.noShow, 1);
  assert.equal(summary.missed, 1);
});

void test("cancelling a future appointment still counts as a cancellation", () => {
  const summary = summarizeClientReliability(
    [
      visit({
        status: "CANCELLED_CLIENT",
        startTime: new Date("2026-09-20T09:00:00.000Z"),
        endTime: new Date("2026-09-20T10:00:00.000Z"),
      }),
    ],
    NOW,
  );

  assert.equal(summary.resolved, 1);
  assert.equal(summary.cancelledClient, 1);
  assert.equal(summary.missed, 1);
});

void test("the salon's own cancellations are an exception but not the client's miss", () => {
  const summary = summarizeClientReliability(
    [visit({ status: "COMPLETED" }), visit({ status: "CANCELLED_SALON" })],
    NOW,
  );

  assert.equal(summary.missed, 0);
  assert.equal(summary.exceptions, 1);
  assert.equal(summary.cancelledSalon, 1);
});

void test("each dimension is grouped on its own id and sorted worst first", () => {
  const summary = summarizeClientReliability(
    [
      visit({ status: "COMPLETED" }),
      visit({ status: "COMPLETED" }),
      visit({ status: "COMPLETED", workerId: 2, workerName: "Iva" }),
      visit({ status: "NO_SHOW", workerId: 2, workerName: "Iva" }),
      visit({
        status: "CANCELLED_CLIENT",
        workerId: 2,
        workerName: "Iva",
        serviceId: 11,
        serviceName: "Pedikura",
        locationId: "loc-2",
        locationName: "Trešnjevka",
      }),
    ],
    NOW,
  );

  assert.deepEqual(
    summary.byWorker.rows.map((row) => [row.label, row.resolved, row.missed]),
    [
      ["Iva", 3, 2],
      ["Ana", 2, 0],
    ],
  );
  // Both services carry one miss; the busier one wins the tie, so a single
  // bad visit on a service booked once cannot lead the chart.
  assert.deepEqual(
    summary.byService.rows.map((row) => [row.label, row.resolved, row.missed]),
    [
      ["Manikura", 4, 1],
      ["Pedikura", 1, 1],
    ],
  );
  assert.deepEqual(
    summary.byLocation.rows.map((row) => [row.label, row.resolved, row.missed]),
    [
      ["Centar", 4, 1],
      ["Trešnjevka", 1, 1],
    ],
  );
});

void test("workers sharing a name stay separate rows", () => {
  const summary = summarizeClientReliability(
    [
      visit({ status: "COMPLETED", workerId: 1, workerName: "Ana" }),
      visit({ status: "NO_SHOW", workerId: 2, workerName: "Ana" }),
    ],
    NOW,
  );

  assert.equal(summary.byWorker.total, 2);
});
