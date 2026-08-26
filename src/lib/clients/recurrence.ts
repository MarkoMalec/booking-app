import { addWeeks, format, parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export function buildRecurringStarts({
  firstStart,
  timezone,
  intervalWeeks,
  count,
}: {
  firstStart: string;
  timezone: string;
  intervalWeeks: number;
  count: number;
}): string[] {
  const localDate = formatInTimeZone(firstStart, timezone, "yyyy-MM-dd");
  const localTime = formatInTimeZone(firstStart, timezone, "HH:mm");
  return Array.from({ length: count }, (_, index) => {
    const occurrenceDate = format(
      addWeeks(parseISO(localDate), index * intervalWeeks),
      "yyyy-MM-dd",
    );
    return fromZonedTime(
      `${occurrenceDate}T${localTime}`,
      timezone,
    ).toISOString();
  });
}
