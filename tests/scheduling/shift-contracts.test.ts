import assert from "node:assert/strict";
import test from "node:test";
import {
  bulkShiftDeleteSchema,
  shiftAssignmentEditSchema,
  shiftAssignmentSchema,
  shiftPresetSchema,
  workerScheduleExceptionMutationSchema,
  workerScheduleSchema,
} from "../../src/lib/scheduling/contracts.js";

void test("bulk cleanup validates scopes, worker filters and kept presets", () => {
  assert.equal(
    bulkShiftDeleteSchema.safeParse({
      scope: "FUTURE",
      referenceDate: "2026-08-26",
      workerIds: [2, 3],
      keepPresetIds: [7],
      dryRun: true,
    }).success,
    true,
  );
  assert.equal(
    bulkShiftDeleteSchema.safeParse({
      scope: "CUSTOM",
      referenceDate: "2026-08-26",
      workerIds: [2, 2],
      keepPresetIds: [],
      dryRun: true,
    }).success,
    false,
  );
});

void test("shift presets require safe names, colors and clock ranges", () => {
  assert.equal(
    shiftPresetSchema.safeParse({
      name: "Jutarnja",
      startsAt: "07:00",
      endsAt: "15:00",
      color: "#0EA5E9",
    }).success,
    true,
  );
  assert.equal(
    shiftPresetSchema.safeParse({
      name: "Neispravna",
      startsAt: "15:00",
      endsAt: "07:00",
      color: "blue",
    }).success,
    false,
  );
});

void test("planner assignments validate alternating weekly and daily patterns", () => {
  assert.equal(
    shiftAssignmentSchema.safeParse({
      workerIds: [2, 3],
      shiftPresetId: 1,
      effectiveFrom: "2026-08-24",
      effectiveTo: "2027-08-23",
      recurrenceKind: "WEEKLY",
      recurrenceInterval: 2,
      daysOfWeek: [1, 3, 5],
    }).success,
    true,
  );
  assert.equal(
    shiftAssignmentSchema.safeParse({
      workerIds: [2],
      shiftPresetId: 1,
      effectiveFrom: "2026-08-24",
      effectiveTo: null,
      recurrenceKind: "DAILY",
      recurrenceInterval: 2,
      daysOfWeek: [1],
    }).success,
    false,
  );
});

void test("worker schedule editor accepts a bounded daily repeating shift", () => {
  const result = workerScheduleSchema.safeParse({
    shifts: [
      {
        dayOfWeek: 1,
        startsAt: "07:00",
        endsAt: "15:00",
        shiftPresetId: 1,
        effectiveFrom: "2026-08-24",
        effectiveTo: null,
        recurrenceKind: "DAILY",
        recurrenceInterval: 2,
        recurrenceAnchor: "2026-08-24",
      },
    ],
    breaks: [],
    exceptions: [],
  });

  assert.equal(result.success, true);
});

void test("worker availability can be saved without replacing planner shifts", () => {
  assert.equal(
    workerScheduleSchema.safeParse({ breaks: [], exceptions: [] }).success,
    true,
  );
});

void test("team absence mutations are location scoped and use valid date ranges", () => {
  assert.equal(
    workerScheduleExceptionMutationSchema.safeParse({
      workerId: 2,
      locationId: "location_1",
      type: "VACATION",
      startsAt: "2026-09-01T07:00:00.000Z",
      endsAt: "2026-09-05T15:00:00.000Z",
      reason: "Godišnji odmor",
    }).success,
    true,
  );
  assert.equal(
    workerScheduleExceptionMutationSchema.safeParse({
      workerId: 2,
      locationId: "location_1",
      type: "SICKNESS",
      startsAt: "2026-09-05T15:00:00.000Z",
      endsAt: "2026-09-01T07:00:00.000Z",
    }).success,
    false,
  );
});

void test("shift edits validate custom breaks inside the shift", () => {
  assert.equal(
    shiftAssignmentEditSchema.safeParse({
      occurrenceDate: "2026-08-24",
      scope: "OCCURRENCE",
      startsAt: "15:00",
      endsAt: "23:00",
      note: "Kasniji dolazak",
      breakMode: "CUSTOM",
      breaks: [{ startsAt: "19:00", endsAt: "19:30", label: "Pauza" }],
    }).success,
    true,
  );
  assert.equal(
    shiftAssignmentEditSchema.safeParse({
      occurrenceDate: "2026-08-24",
      scope: "OCCURRENCE",
      startsAt: "15:00",
      endsAt: "23:00",
      breakMode: "CUSTOM",
      breaks: [{ startsAt: "14:30", endsAt: "15:30" }],
    }).success,
    false,
  );
});
