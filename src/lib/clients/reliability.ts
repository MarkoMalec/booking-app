import type { AppointmentStatus } from "@prisma/client";
import { resolveAppointmentStatus } from "../scheduling/appointmentStatus.ts";

/**
 * Where one client's cancellations and no-shows actually land.
 *
 * A bare rate ("20% propuštenih") is not something reception can act on: the
 * same twenty percent means one thing spread evenly over every worker and
 * service, and something else entirely when every miss sits on one worker or
 * one treatment. So the counts are kept per dimension and drawn side by side.
 *
 * The outcome of a visit is never re-derived here -- it comes from
 * `resolveAppointmentStatus`, the same rule the status badges render -- so the
 * chart cannot contradict the history list it sits above.
 */

/** Long tails are all zeroes, and the card is a glance, not a report. */
export const RELIABILITY_ROW_LIMIT = 6;

export type ReliabilityCounts = {
  completed: number;
  noShow: number;
  cancelledClient: number;
  cancelledSalon: number;
};

type ReliabilityOutcome = keyof ReliabilityCounts;

/**
 * Statuses that settle a visit. Everything else -- still to come, in the chair,
 * waiting on a confirmation -- has no outcome yet and is left out of both the
 * numerator and the denominator.
 */
const OUTCOME_BY_STATUS: Partial<Record<AppointmentStatus, ReliabilityOutcome>> =
  {
    COMPLETED: "completed",
    NO_SHOW: "noShow",
    CANCELLED_CLIENT: "cancelledClient",
    CANCELLED_SALON: "cancelledSalon",
  };

export type ReliabilityRow = ReliabilityCounts & {
  key: string;
  label: string;
  /** Settled visits: the denominator this row is read against. */
  resolved: number;
  /** What the client did -- no-shows plus their own cancellations. */
  missed: number;
};

export type ReliabilityBreakdown = {
  rows: ReliabilityRow[];
  /** How many there were before the tail was trimmed. */
  total: number;
};

export type ClientReliability = ReliabilityCounts & {
  resolved: number;
  missed: number;
  /** Every exception, the salon's own cancellations included. */
  exceptions: number;
  byWorker: ReliabilityBreakdown;
  byService: ReliabilityBreakdown;
  byLocation: ReliabilityBreakdown;
};

export type ReliabilityAppointment = {
  status: string;
  startTime: Date;
  endTime: Date;
  workerId: number;
  workerName: string | null;
  serviceId: number;
  serviceName: string;
  locationId: string;
  locationName: string;
};

export function summarizeClientReliability(
  appointments: ReliabilityAppointment[],
  now: Date = new Date(),
): ClientReliability {
  const totals: ReliabilityCounts = {
    completed: 0,
    noShow: 0,
    cancelledClient: 0,
    cancelledSalon: 0,
  };
  const workers = new Map<string, ReliabilityRow>();
  const services = new Map<string, ReliabilityRow>();
  const locations = new Map<string, ReliabilityRow>();

  for (const appointment of appointments) {
    const outcome =
      OUTCOME_BY_STATUS[resolveAppointmentStatus(appointment, now)];
    if (!outcome) continue;
    totals[outcome] += 1;
    tally(
      workers,
      String(appointment.workerId),
      appointment.workerName ?? "Djelatnik",
      outcome,
    );
    tally(
      services,
      String(appointment.serviceId),
      appointment.serviceName,
      outcome,
    );
    tally(locations, appointment.locationId, appointment.locationName, outcome);
  }

  const missed = totals.noShow + totals.cancelledClient;
  return {
    ...totals,
    resolved:
      totals.completed +
      totals.noShow +
      totals.cancelledClient +
      totals.cancelledSalon,
    missed,
    exceptions: missed + totals.cancelledSalon,
    byWorker: breakdown(workers),
    byService: breakdown(services),
    byLocation: breakdown(locations),
  };
}

function tally(
  rows: Map<string, ReliabilityRow>,
  key: string,
  label: string,
  outcome: ReliabilityOutcome,
) {
  const row = rows.get(key) ?? {
    key,
    label,
    completed: 0,
    noShow: 0,
    cancelledClient: 0,
    cancelledSalon: 0,
    resolved: 0,
    missed: 0,
  };
  row[outcome] += 1;
  row.resolved += 1;
  if (outcome === "noShow" || outcome === "cancelledClient") row.missed += 1;
  rows.set(key, row);
}

/**
 * Worst first, so the tail `RELIABILITY_ROW_LIMIT` cuts is the part with
 * nothing to report -- never the row somebody needed to see.
 */
function breakdown(rows: Map<string, ReliabilityRow>): ReliabilityBreakdown {
  const sorted = [...rows.values()].sort(
    (left, right) =>
      right.missed - left.missed ||
      right.cancelledSalon - left.cancelledSalon ||
      right.resolved - left.resolved ||
      left.label.localeCompare(right.label, "hr"),
  );
  return { rows: sorted.slice(0, RELIABILITY_ROW_LIMIT), total: sorted.length };
}
