/**
 * A week of open/closed rows, and the pure helpers around it.
 *
 * Kept out of the `WeeklyHours` component so the server page can normalise a
 * location's or a worker's hours before sending them down: importing a value
 * from a `"use client"` module on the server yields a client reference, not a
 * callable function.
 */

export type DayHours = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

/** `dayOfWeek` follows Postgres/JS: 0 is Sunday. Display order starts Monday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const DAY_NAMES: Record<number, string> = {
  0: "Nedjelja",
  1: "Ponedjeljak",
  2: "Utorak",
  3: "Srijeda",
  4: "Četvrtak",
  5: "Petak",
  6: "Subota",
};

const DEFAULT_OPENS_AT = "09:00";
const DEFAULT_CLOSES_AT = "17:00";

/**
 * Sorts an arbitrary week into display order and fills in every missing day as
 * closed, so the editor always renders exactly seven rows no matter how few
 * the database happens to hold.
 */
export function normalizeWeek(hours: readonly DayHours[]): DayHours[] {
  const byDay = new Map(hours.map((entry) => [entry.dayOfWeek, entry]));
  return WEEK_ORDER.map((dayOfWeek) => {
    const entry = byDay.get(dayOfWeek);
    return {
      dayOfWeek,
      opensAt: entry?.opensAt ?? DEFAULT_OPENS_AT,
      closesAt: entry?.closesAt ?? DEFAULT_CLOSES_AT,
      isClosed: entry?.isClosed ?? true,
    };
  });
}

/** The first message a week is wrong, or null when it is fine. */
export function weekHasError(week: readonly DayHours[]): string | null {
  const open = week.filter((day) => !day.isClosed);
  if (!open.length) return "Označite barem jedan dan u kojem se radi.";
  const broken = open.find((day) => day.opensAt >= day.closesAt);
  if (broken) {
    return `${DAY_NAMES[broken.dayOfWeek]}: vrijeme završetka mora biti nakon početka.`;
  }
  return null;
}
