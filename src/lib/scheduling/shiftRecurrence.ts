export type ShiftRecurrenceKindValue = "WEEKLY" | "DAILY";

export type RecurringShiftRule = {
  dayOfWeek: number;
  effectiveFrom?: string | Date | null;
  effectiveTo?: string | Date | null;
  recurrenceKind?: ShiftRecurrenceKindValue | null;
  recurrenceInterval?: number | null;
  recurrenceAnchor?: string | Date | null;
};

export type PrioritizedShiftRule = RecurringShiftRule & {
  isPlannerOverride?: boolean | null;
  createdAt?: string | Date | null;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function formatScheduleDate(value: string | Date): string {
  if (typeof value === "string") {
    if (DATE_PATTERN.test(value)) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? ""
      : parsed.toISOString().slice(0, 10);
  }
  return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
}

function dateNumber(value: string | Date): number | null {
  const normalized = formatScheduleDate(value);
  if (!DATE_PATTERN.test(normalized)) return null;
  const timestamp = Date.parse(`${normalized}T00:00:00.000Z`);
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10) === normalized
    ? timestamp
    : null;
}

export function weekdayForScheduleDate(value: string | Date): number {
  const timestamp = dateNumber(value);
  if (timestamp === null) return -1;
  return new Date(timestamp).getUTCDay();
}

function mondayFor(timestamp: number): number {
  const weekday = new Date(timestamp).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  return timestamp - daysSinceMonday * DAY_MS;
}

export function isShiftActiveOnDate(
  rule: RecurringShiftRule,
  date: string,
): boolean {
  const target = dateNumber(date);
  if (target === null) return false;
  const from = rule.effectiveFrom ? dateNumber(rule.effectiveFrom) : null;
  const to = rule.effectiveTo ? dateNumber(rule.effectiveTo) : null;
  if ((from !== null && target < from) || (to !== null && target > to)) {
    return false;
  }

  const interval = Math.max(1, Math.trunc(rule.recurrenceInterval ?? 1));
  const kind = rule.recurrenceKind ?? "WEEKLY";
  const anchor = rule.recurrenceAnchor
    ? dateNumber(rule.recurrenceAnchor)
    : (from ?? Date.parse("1970-01-05T00:00:00.000Z"));
  if (anchor === null) return false;

  if (kind === "DAILY") {
    const differenceInDays = Math.round((target - anchor) / DAY_MS);
    return ((differenceInDays % interval) + interval) % interval === 0;
  }

  if (weekdayForScheduleDate(date) !== rule.dayOfWeek) return false;
  const differenceInWeeks = Math.round(
    (mondayFor(target) - mondayFor(anchor)) / (7 * DAY_MS),
  );
  return ((differenceInWeeks % interval) + interval) % interval === 0;
}

function createdAtNumber(value: string | Date | null | undefined): number {
  if (!value) return 0;
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export function effectiveShiftRulesForDate<T extends PrioritizedShiftRule>(
  rules: T[],
  date: string,
): T[] {
  const active = rules.filter(
    (rule) =>
      rule.recurrenceKind == null || isShiftActiveOnDate(rule, date),
  );
  const overrides = active.filter((rule) => rule.isPlannerOverride);
  if (!overrides.length) return active;
  const newest = Math.max(
    ...overrides.map((rule) => createdAtNumber(rule.createdAt)),
  );
  return overrides.filter((rule) => createdAtNumber(rule.createdAt) === newest);
}
