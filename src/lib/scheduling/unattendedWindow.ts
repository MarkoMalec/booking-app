/**
 * Some services stop needing the worker part of the way through: the client
 * keeps the chair while colour develops, and the worker is free to take a short
 * visit -- a "međutermin" -- in between.
 *
 * The window is configured on the service as an offset from the start plus a
 * length, and resolved into instants that are snapshotted onto each appointment,
 * so a later catalog edit never rewrites what an existing appointment occupies.
 */
import type { Interval } from "./intervals.ts";

/** Both attended phases must stay long enough to be real work. */
export const MINIMUM_ATTENDED_PHASE_MINUTES = 5;
export const MINIMUM_UNATTENDED_MINUTES = 5;

/** The shortest service that can carry a window at all: 5 + 5 + 5. */
export const MINIMUM_SERVICE_MINUTES_FOR_WINDOW =
  MINIMUM_ATTENDED_PHASE_MINUTES * 2 + MINIMUM_UNATTENDED_MINUTES;

export type UnattendedWindowRule = {
  unattendedOffsetMinutes: number | null;
  unattendedDurationMinutes: number | null;
};

export type UnattendedPhases = {
  attendedBeforeMinutes: number;
  unattendedMinutes: number;
  attendedAfterMinutes: number;
};

export type UnattendedWindowSnapshot = {
  unattendedStartsAt: Date;
  unattendedEndsAt: Date;
};

export type OccupancySource = {
  startTime: Date;
  endTime: Date;
  unattendedStartsAt?: Date | null;
  unattendedEndsAt?: Date | null;
};

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function isConfigured(rule: UnattendedWindowRule): rule is {
  unattendedOffsetMinutes: number;
  unattendedDurationMinutes: number;
} {
  return (
    Number.isInteger(rule.unattendedOffsetMinutes) &&
    Number.isInteger(rule.unattendedDurationMinutes)
  );
}

/**
 * The three phases for a visit of `durationMinutes`, or null when the window
 * cannot apply: either it is unset, or a worker/location duration override
 * leaves no room for the worker to come back to the client.
 */
export function unattendedPhases(
  rule: UnattendedWindowRule,
  durationMinutes: number,
): UnattendedPhases | null {
  if (!isConfigured(rule) || !Number.isInteger(durationMinutes)) return null;
  const attendedBeforeMinutes = rule.unattendedOffsetMinutes;
  const unattendedMinutes = rule.unattendedDurationMinutes;
  const attendedAfterMinutes =
    durationMinutes - attendedBeforeMinutes - unattendedMinutes;

  if (
    attendedBeforeMinutes < MINIMUM_ATTENDED_PHASE_MINUTES ||
    unattendedMinutes < MINIMUM_UNATTENDED_MINUTES ||
    attendedAfterMinutes < MINIMUM_ATTENDED_PHASE_MINUTES
  ) {
    return null;
  }

  return { attendedBeforeMinutes, unattendedMinutes, attendedAfterMinutes };
}

/** Whether the configured window survives an effective duration. */
export function unattendedWindowApplies(
  rule: UnattendedWindowRule,
  durationMinutes: number,
): boolean {
  return unattendedPhases(rule, durationMinutes) !== null;
}

/**
 * Resolve the rule against one concrete appointment. The result is what gets
 * written to `Appointment.unattendedStartsAt` / `unattendedEndsAt`.
 */
export function resolveUnattendedWindow(input: {
  startTime: Date;
  durationMinutes: number;
  rule: UnattendedWindowRule;
}): UnattendedWindowSnapshot | null {
  const phases = unattendedPhases(input.rule, input.durationMinutes);
  if (!phases) return null;
  const unattendedStartsAt = addMinutes(
    input.startTime,
    phases.attendedBeforeMinutes,
  );
  return {
    unattendedStartsAt,
    unattendedEndsAt: addMinutes(unattendedStartsAt, phases.unattendedMinutes),
  };
}

/**
 * What the worker is actually busy with. An appointment without a window is one
 * interval; one with a window is the work either side of it.
 *
 * Availability is always computed by subtracting these, never by adding free
 * time back, so breaks, absences, closures and shift edges keep applying
 * untouched. A snapshot that no longer makes sense falls back to the whole
 * appointment, which is the safe direction.
 */
export function occupiedIntervals(appointment: OccupancySource): Interval[] {
  const { startTime, endTime, unattendedStartsAt, unattendedEndsAt } =
    appointment;
  if (
    !unattendedStartsAt ||
    !unattendedEndsAt ||
    unattendedStartsAt <= startTime ||
    unattendedEndsAt >= endTime ||
    unattendedEndsAt <= unattendedStartsAt
  ) {
    return [{ start: startTime, end: endTime }];
  }
  return [
    { start: startTime, end: unattendedStartsAt },
    { start: unattendedEndsAt, end: endTime },
  ];
}

/**
 * Whether two appointments need the same worker at the same moment. Plain range
 * overlap is not enough once a window exists: a `međutermin` sits inside
 * another appointment's range on purpose.
 */
export function occupancyOverlaps(
  left: OccupancySource,
  right: OccupancySource,
): boolean {
  const rightIntervals = occupiedIntervals(right);
  return occupiedIntervals(left).some((first) =>
    rightIntervals.some(
      (second) => first.start < second.end && first.end > second.start,
    ),
  );
}
