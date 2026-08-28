import { fromZonedTime } from "date-fns-tz";
import { formatScheduleDate } from "./shiftRecurrence.ts";

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function utcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export function addCalendarDays(value: string, amount: number) {
  return formatScheduleDate(
    new Date(utcDate(value).getTime() + amount * DAY_MS),
  );
}

export function calendarRangeDates(from: string, to: string) {
  const dates: string[] = [];
  let date = from;
  while (date <= to) {
    dates.push(date);
    date = addCalendarDays(date, 1);
  }
  return dates;
}

export function initialCalendarRange(today: string) {
  const weekday = utcDate(today).getUTCDay();
  const from = addCalendarDays(today, -((weekday + 6) % 7));
  return { from, to: addCalendarDays(from, 6) };
}

export function parseCalendarRange(
  from: string | null,
  to: string | null,
  timezone: string,
) {
  if (!from || !to || !DATE_PATTERN.test(from) || !DATE_PATTERN.test(to)) {
    return null;
  }
  const fromDate = utcDate(from);
  const toDate = utcDate(to);
  if (
    Number.isNaN(fromDate.getTime()) ||
    Number.isNaN(toDate.getTime()) ||
    formatScheduleDate(fromDate) !== from ||
    formatScheduleDate(toDate) !== to ||
    fromDate > toDate ||
    (toDate.getTime() - fromDate.getTime()) / DAY_MS > 93
  ) {
    return null;
  }

  return {
    from,
    to,
    startTime: {
      gte: fromZonedTime(`${from}T00:00:00`, timezone),
      lt: fromZonedTime(`${addCalendarDays(to, 1)}T00:00:00`, timezone),
    },
  };
}
