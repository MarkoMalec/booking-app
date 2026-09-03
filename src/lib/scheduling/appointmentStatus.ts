/**
 * One appointment carries two different things under the name "status".
 *
 * `Appointment.status` stores a *decision*: what a person, or the system on
 * their behalf, settled about the visit. There are only four of those, and
 * three of them are exceptions — cancelled by the salon, cancelled by the
 * client, or a no-show.
 *
 * What the calendar shows is a *fact about the clock*: a visit that has started
 * is running, a visit whose end time has passed is done. Those are not
 * decisions, so nothing writes them and no job sweeps for them. They are
 * derived here, at read time, from `startTime`, `endTime` and now.
 *
 * The point is that staff never click to keep the board accurate. The only two
 * clicks left are the two the clock cannot know: "this one isn't settled yet"
 * and "they never came".
 *
 * Every surface — the overview agenda, the calendar, the client record, the
 * scheduler — must render through `resolveAppointmentStatus` so they cannot
 * drift apart, and every query that means "actually happened" must use
 * `completedAppointmentWhere` for the same reason.
 */
import { AppointmentStatus } from "@prisma/client";

/**
 * Statuses that still hold a place in the diary. Anything else -- cancelled
 * either way, or a no-show -- has released its slot and stops being a reason to
 * keep a worker qualified or a slot blocked.
 *
 * Lives here rather than beside the overlap trigger so that plain Node can
 * import it: the trigger's module is `server-only`, and this is just a list.
 */
export const BLOCKING_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_PROGRESS,
];

/**
 * Statuses that outrank the clock. A cancelled visit stays cancelled after its
 * end time passes, and a no-show never becomes "Završeno" — that is precisely
 * the record the salon wants to keep about the client.
 */
export const STICKY_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.CANCELLED_CLIENT,
  AppointmentStatus.CANCELLED_SALON,
  AppointmentStatus.NO_SHOW,
];

/**
 * Statuses a person may set by hand. `CONFIRMED` is the default every
 * appointment is born with, so it is offered as the way back from a flag.
 */
export const SELECTABLE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.PENDING,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.NO_SHOW,
  AppointmentStatus.CANCELLED_CLIENT,
  AppointmentStatus.CANCELLED_SALON,
];

/**
 * Flags that describe the wait before a visit and are answered by the clock the
 * moment it starts. "Not settled yet" and "they're here in reception" both stop
 * meaning anything once the client is in the chair.
 */
const PRE_START_FLAGS: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CHECKED_IN,
];

/**
 * Accepts a plain string because several UI types carry the status as one. An
 * unrecognised value is not sticky, so the clock decides — the safe fallback.
 */
export function isStickyAppointmentStatus(status: string): boolean {
  return (STICKY_APPOINTMENT_STATUSES as string[]).includes(status);
}

/**
 * What to show for this appointment right now.
 *
 * `IN_PROGRESS` and `COMPLETED` are only ever produced here; a stored value of
 * either — rows written before statuses were derived — re-derives to the same
 * answer, so no backfill is needed.
 */
export function resolveAppointmentStatus(
  appointment: {
    status: string;
    startTime: Date | string;
    endTime: Date | string;
  },
  now: Date | string = new Date(),
): AppointmentStatus {
  if (isStickyAppointmentStatus(appointment.status)) {
    return appointment.status as AppointmentStatus;
  }

  const instant = new Date(now).getTime();
  if (instant >= new Date(appointment.endTime).getTime()) {
    return AppointmentStatus.COMPLETED;
  }
  if (instant >= new Date(appointment.startTime).getTime()) {
    return AppointmentStatus.IN_PROGRESS;
  }
  return (PRE_START_FLAGS as string[]).includes(appointment.status)
    ? (appointment.status as AppointmentStatus)
    : AppointmentStatus.CONFIRMED;
}

/**
 * The query form of "`resolveAppointmentStatus` would say COMPLETED": the visit
 * is over and nothing overrode it. This is the basis for money — client spend
 * and the day's earned revenue — so it lives next to the display rule rather
 * than being spelled out again at each call site.
 */
export function completedAppointmentWhere(now: Date = new Date()) {
  return {
    endTime: { lte: now },
    status: { notIn: STICKY_APPOINTMENT_STATUSES },
  };
}

/** The mirror of `completedAppointmentWhere`: still to come, or under way. */
export function upcomingAppointmentWhere(now: Date = new Date()) {
  return {
    endTime: { gt: now },
    status: { notIn: STICKY_APPOINTMENT_STATUSES },
  };
}
