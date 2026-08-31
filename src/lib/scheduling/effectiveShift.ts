/**
 * Location opening hours clip worker shifts.
 *
 * A shift is a plan; the location's opening hours are the constraint. A worker
 * whose Saturday template says 08:00–14:00 at a location that opens at 09:00
 * genuinely works 09:00–14:00, and booking availability has always generated
 * slots that way (`slotGenerator`, `schedulerAvailability` and
 * `dashboard/capacity` all intersect the two). This module expresses the same
 * intersection on the clock strings the planner and the schedule overview
 * render, so those surfaces — and any hours they add up — agree with what the
 * booking engine actually allows instead of showing the raw template.
 */

export type ClockRange = { startsAt: string; endsAt: string };

export type OpeningHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export function clockMinutes(value: string): number {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

function clockString(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(
    clamped % 60,
  ).padStart(2, "0")}`;
}

export function openingHourForDay(
  openingHours: OpeningHour[],
  dayOfWeek: number,
): OpeningHour | null {
  return openingHours.find((entry) => entry.dayOfWeek === dayOfWeek) ?? null;
}

/**
 * The part of `shift` that falls inside the location's opening hours, or `null`
 * when the location is closed that day or the shift lies entirely outside them.
 * A shift with no overlap is not effective working time and must not be counted
 * as one — it is reported separately rather than clamped to an empty range.
 */
export function effectiveShiftRange<T extends ClockRange>(
  shift: T,
  openingHour: OpeningHour | null | undefined,
): ClockRange | null {
  if (!openingHour || openingHour.isClosed) return null;
  const start = Math.max(
    clockMinutes(shift.startsAt),
    clockMinutes(openingHour.opensAt),
  );
  const end = Math.min(
    clockMinutes(shift.endsAt),
    clockMinutes(openingHour.closesAt),
  );
  if (end <= start) return null;
  return { startsAt: clockString(start), endsAt: clockString(end) };
}

/** True when opening hours actually shorten the configured shift. */
export function isShiftClipped(
  shift: ClockRange,
  effective: ClockRange | null,
): boolean {
  if (!effective) return true;
  return (
    effective.startsAt !== shift.startsAt || effective.endsAt !== shift.endsAt
  );
}

export function rangeMinutes(range: ClockRange): number {
  return Math.max(0, clockMinutes(range.endsAt) - clockMinutes(range.startsAt));
}

/** Whole hours with at most one decimal, e.g. `7,5 h`. */
export function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return `${new Intl.NumberFormat("hr-HR", {
    maximumFractionDigits: 1,
  }).format(hours)} h`;
}
