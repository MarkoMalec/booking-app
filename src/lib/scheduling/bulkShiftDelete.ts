import {
  formatScheduleDate,
  isShiftActiveOnDate,
  weekdayForScheduleDate,
  type RecurringShiftRule,
} from "./shiftRecurrence.ts";

export type BulkShiftDeleteScope =
  | "DAY"
  | "WEEK"
  | "MONTH"
  | "YEAR"
  | "FUTURE"
  | "ALL";

export type BulkShiftRuleRemoval =
  | { kind: "DELETE" }
  | { kind: "UPDATE_END"; effectiveTo: string }
  | { kind: "UPDATE_START"; effectiveFrom: string }
  | { kind: "SPLIT"; beforeTo: string; afterFrom: string };

const DAY_MS = 86_400_000;

function databaseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function addScheduleDays(value: string, amount: number): string {
  return formatScheduleDate(
    new Date(databaseDate(value).getTime() + amount * DAY_MS),
  );
}

function startOfWeek(value: string): string {
  const weekday = weekdayForScheduleDate(value);
  return addScheduleDays(value, -((weekday + 6) % 7));
}

function endOfMonth(value: string): string {
  const date = databaseDate(`${value.slice(0, 7)}-01`);
  return formatScheduleDate(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
  );
}

export function resolveBulkDeleteRange(
  scope: BulkShiftDeleteScope,
  referenceDate: string,
): { from: string | null; to: string | null } {
  if (scope === "ALL") return { from: null, to: null };
  if (scope === "FUTURE") return { from: referenceDate, to: null };
  if (scope === "DAY") return { from: referenceDate, to: referenceDate };
  if (scope === "WEEK") {
    const from = startOfWeek(referenceDate);
    return { from, to: addScheduleDays(from, 6) };
  }
  if (scope === "MONTH") {
    return {
      from: `${referenceDate.slice(0, 7)}-01`,
      to: endOfMonth(referenceDate),
    };
  }
  const year = referenceDate.slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function ruleOccursInBulkDeleteRange(
  rule: RecurringShiftRule,
  range: { from: string | null; to: string | null },
): boolean {
  if (!range.from) return true;
  const ruleFrom = rule.effectiveFrom
    ? formatScheduleDate(rule.effectiveFrom)
    : null;
  const ruleTo = rule.effectiveTo ? formatScheduleDate(rule.effectiveTo) : null;
  if (ruleTo && ruleTo < range.from) return false;
  if (range.to && ruleFrom && ruleFrom > range.to) return false;

  const searchFrom = ruleFrom && ruleFrom > range.from ? ruleFrom : range.from;
  const cadenceSearchEnd = addScheduleDays(searchFrom, 370);
  const searchTo = [range.to, ruleTo, cadenceSearchEnd]
    .filter((value): value is string => Boolean(value))
    .sort()[0]!;
  for (
    let date = searchFrom;
    date <= searchTo;
    date = addScheduleDays(date, 1)
  ) {
    if (isShiftActiveOnDate(rule, date)) return true;
  }
  return false;
}

export function planBulkShiftRuleRemoval(
  rule: Pick<RecurringShiftRule, "effectiveFrom" | "effectiveTo">,
  range: { from: string | null; to: string | null },
): BulkShiftRuleRemoval {
  if (!range.from) return { kind: "DELETE" };
  const ruleFrom = rule.effectiveFrom
    ? formatScheduleDate(rule.effectiveFrom)
    : null;
  const ruleTo = rule.effectiveTo ? formatScheduleDate(rule.effectiveTo) : null;
  const keepBefore = !ruleFrom || ruleFrom < range.from;

  if (!range.to) {
    return keepBefore
      ? {
          kind: "UPDATE_END",
          effectiveTo: addScheduleDays(range.from, -1),
        }
      : { kind: "DELETE" };
  }

  const keepAfter = !ruleTo || ruleTo > range.to;
  if (keepBefore && keepAfter) {
    return {
      kind: "SPLIT",
      beforeTo: addScheduleDays(range.from, -1),
      afterFrom: addScheduleDays(range.to, 1),
    };
  }
  if (keepBefore) {
    return {
      kind: "UPDATE_END",
      effectiveTo: addScheduleDays(range.from, -1),
    };
  }
  if (keepAfter) {
    return {
      kind: "UPDATE_START",
      effectiveFrom: addScheduleDays(range.to, 1),
    };
  }
  return { kind: "DELETE" };
}
