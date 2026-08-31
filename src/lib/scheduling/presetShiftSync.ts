import type { Prisma, PrismaClient } from "@prisma/client";
import { formatScheduleDate } from "./shiftRecurrence.ts";

/**
 * Keeping the planner in step with an edited shift template.
 *
 * A `ShiftPreset` is a template; every `WorkerShift` it generated copied the
 * template's clock times at the moment it was created. Changing the template
 * therefore leaves those shifts on the old times and the planner drifts away
 * from what the preset says.
 *
 * Two rules keep that honest:
 *
 * - Only shifts that still carry the template's *previous* times are touched.
 *   A shift whose times were edited by hand in the planner has deliberately
 *   diverged and is never overwritten.
 * - Past occurrences are never rewritten. A rule that only starts in the future
 *   is updated in place; a rule that already ran is split — closed off the day
 *   before today and continued as a new rule with the new times — the same
 *   split the "FUTURE" delete scope performs.
 */

type Transaction = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

const DAY_MS = 86_400_000;

function databaseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addScheduleDays(value: string, amount: number): string {
  return formatScheduleDate(
    new Date(databaseDate(value).getTime() + amount * DAY_MS),
  );
}

export type PresetShiftMismatch = {
  workerId: number;
  workerName: string | null;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
};

const mismatchSelect = {
  id: true,
  workerId: true,
  dayOfWeek: true,
  startsAt: true,
  endsAt: true,
  effectiveFrom: true,
  effectiveTo: true,
  recurrenceKind: true,
  recurrenceInterval: true,
  recurrenceAnchor: true,
  isPlannerOverride: true,
  breakMode: true,
  note: true,
  createdAt: true,
  businessId: true,
  locationId: true,
  shiftPresetId: true,
  breaks: {
    select: { startsAt: true, endsAt: true, label: true },
    orderBy: { startsAt: "asc" as const },
  },
  worker: { select: { user: { select: { name: true } } } },
} satisfies Prisma.WorkerShiftSelect;

function whereStillRunning(
  businessId: string,
  locationId: string,
  presetId: number,
  previous: { startsAt: string; endsAt: string },
  today: Date,
): Prisma.WorkerShiftWhereInput {
  return {
    businessId,
    locationId,
    shiftPresetId: presetId,
    startsAt: previous.startsAt,
    endsAt: previous.endsAt,
    // Rules that ended before today are history and stay untouched.
    OR: [{ effectiveTo: null }, { effectiveTo: { gte: today } }],
  };
}

/** Future shifts still on the template's old times, for the confirmation dialog. */
export async function findPresetShiftMismatches(
  client: Transaction,
  options: {
    businessId: string;
    locationId: string;
    presetId: number;
    previous: { startsAt: string; endsAt: string };
    today: Date;
  },
): Promise<PresetShiftMismatch[]> {
  const rows = await client.workerShift.findMany({
    where: whereStillRunning(
      options.businessId,
      options.locationId,
      options.presetId,
      options.previous,
      options.today,
    ),
    select: mismatchSelect,
    orderBy: [{ workerId: "asc" }, { dayOfWeek: "asc" }],
  });
  return rows.map((row) => ({
    workerId: row.workerId,
    workerName: row.worker.user.name,
    dayOfWeek: row.dayOfWeek,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
  }));
}

/** Moves those shifts onto the template's new times. Returns how many changed. */
export async function syncPresetShifts(
  transaction: Transaction,
  options: {
    businessId: string;
    locationId: string;
    presetId: number;
    previous: { startsAt: string; endsAt: string };
    next: { startsAt: string; endsAt: string };
    today: string;
  },
): Promise<number> {
  const todayDate = databaseDate(options.today);
  const rows = await transaction.workerShift.findMany({
    where: whereStillRunning(
      options.businessId,
      options.locationId,
      options.presetId,
      options.previous,
      todayDate,
    ),
    select: mismatchSelect,
    orderBy: { id: "asc" },
  });
  if (!rows.length) return 0;

  for (const workerId of [...new Set(rows.map((row) => row.workerId))].sort(
    (left, right) => left - right,
  )) {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
  }

  let changed = 0;
  for (const row of rows) {
    const from = row.effectiveFrom
      ? formatScheduleDate(row.effectiveFrom)
      : null;
    const startsInFuture = from !== null && from >= options.today;

    if (startsInFuture) {
      await transaction.workerShift.update({
        where: { id: row.id },
        data: { startsAt: options.next.startsAt, endsAt: options.next.endsAt },
      });
      changed += 1;
      continue;
    }

    // The rule has already produced occurrences: end it yesterday and carry it
    // forward from today with the new times, so past days keep their old hours.
    await transaction.workerShift.update({
      where: { id: row.id },
      data: {
        effectiveTo: databaseDate(addScheduleDays(options.today, -1)),
      },
    });
    await transaction.workerShift.create({
      data: {
        businessId: row.businessId,
        locationId: row.locationId,
        workerId: row.workerId,
        shiftPresetId: row.shiftPresetId,
        dayOfWeek: row.dayOfWeek,
        startsAt: options.next.startsAt,
        endsAt: options.next.endsAt,
        effectiveFrom: todayDate,
        effectiveTo: row.effectiveTo,
        recurrenceKind: row.recurrenceKind,
        recurrenceInterval: row.recurrenceInterval,
        recurrenceAnchor: row.recurrenceAnchor,
        isPlannerOverride: row.isPlannerOverride,
        breakMode: row.breakMode,
        note: row.note,
        createdAt: row.createdAt,
        breaks: row.breaks.length
          ? {
              create: row.breaks.map((entry) => ({
                businessId: row.businessId,
                locationId: row.locationId,
                workerId: row.workerId,
                dayOfWeek: row.dayOfWeek,
                startsAt: entry.startsAt,
                endsAt: entry.endsAt,
                label: entry.label,
              })),
            }
          : undefined,
      },
    });
    changed += 1;
  }
  return changed;
}
