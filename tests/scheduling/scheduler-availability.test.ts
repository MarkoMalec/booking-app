import assert from "node:assert/strict";
import test from "node:test";
import { buildSchedulerAvailability } from "../../src/lib/scheduling/schedulerAvailability.js";

void test("scheduler availability is materialized for every visible date", () => {
  const availability = buildSchedulerAvailability({
    dates: ["2026-08-24", "2026-08-25", "2026-08-26"],
    timeZone: "Europe/Zagreb",
    workerIds: [7],
    openingHours: [
      {
        dayOfWeek: 1,
        opensAt: "08:00",
        closesAt: "16:00",
        isClosed: false,
      },
      {
        dayOfWeek: 2,
        opensAt: "10:00",
        closesAt: "18:00",
        isClosed: false,
      },
    ],
    closures: [],
    shiftRules: [
      {
        id: 1,
        workerId: 7,
        dayOfWeek: 1,
        startsAt: "09:00",
        endsAt: "15:00",
        recurrenceKind: "WEEKLY",
        recurrenceInterval: 1,
        breakMode: "INHERIT",
      },
      {
        id: 2,
        workerId: 7,
        dayOfWeek: 2,
        startsAt: "11:00",
        endsAt: "17:00",
        recurrenceKind: "WEEKLY",
        recurrenceInterval: 1,
        breakMode: "INHERIT",
      },
    ],
    breaks: [],
    exceptions: [],
  });

  const typesByDate = (date: string) =>
    availability
      .filter((entry) => String(entry.id).includes(date))
      .map((entry) => entry.type);

  assert.deepEqual(typesByDate("2026-08-24"), [
    "outside-opening-hours",
    "outside-opening-hours",
    "worker-shift-gap",
    "worker-shift-gap",
  ]);
  assert.deepEqual(typesByDate("2026-08-25"), [
    "outside-opening-hours",
    "outside-opening-hours",
    "worker-shift-gap",
    "worker-shift-gap",
  ]);
  assert.deepEqual(typesByDate("2026-08-26"), ["location-closed"]);
});

void test("recurring breaks are materialized on each applicable date", () => {
  const availability = buildSchedulerAvailability({
    dates: ["2026-08-24", "2026-08-31"],
    timeZone: "Europe/Zagreb",
    workerIds: [7],
    openingHours: [
      {
        dayOfWeek: 1,
        opensAt: "08:00",
        closesAt: "16:00",
        isClosed: false,
      },
    ],
    closures: [],
    shiftRules: [
      {
        id: 1,
        workerId: 7,
        dayOfWeek: 1,
        startsAt: "08:00",
        endsAt: "16:00",
        recurrenceKind: "WEEKLY",
        recurrenceInterval: 1,
        breakMode: "INHERIT",
      },
    ],
    breaks: [
      {
        id: 12,
        workerId: 7,
        workerShiftId: null,
        dayOfWeek: 1,
        startsAt: "12:00",
        endsAt: "12:30",
        label: "Pauza",
      },
    ],
    exceptions: [],
  });

  assert.deepEqual(
    availability
      .filter((entry) => entry.type === "break")
      .map((entry) => entry.id),
    ["worker-break-12-2026-08-24", "worker-break-12-2026-08-31"],
  );
});
