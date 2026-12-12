import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { workerWeek } from "~/lib/dashboard/capacity";
import { timeLabel } from "~/lib/dashboard/labels";
import { ABSENCE_LABELS, loadLocationRoster } from "~/lib/dashboard/roster";
import type { WorkerListItem } from "~/lib/getAllWorkers";
import type { DashboardContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { addCalendarDays } from "~/lib/scheduling/calendarRange";

export type WorkerTeamInfo = {
  role: "Vlasnik" | "Voditelj" | "Djelatnik";
  /** "u Trešnjevci do 31.12." while an approved transfer runs. */
  transfer: string | null;
  /** Null without a location or without permission to see schedules. */
  today: { status: "working" | "absent" | "off"; label: string } | null;
  weekMinutes: number | null;
};

/** Role, transfer and today's and this week's roster for the team list. */
export async function getWorkerTeamInfo(
  context: DashboardContext,
  workers: WorkerListItem[],
): Promise<Record<number, WorkerTeamInfo>> {
  const businessId = context.business.id;
  const location = context.activeLocation;
  const workerIds = workers.map((worker) => worker.id);
  const now = new Date();
  const timezone = location?.timezone ?? context.business.timezone;
  const today = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const dayStart = fromZonedTime(`${today}T00:00:00`, timezone);
  const canViewSchedules =
    location !== null &&
    hasPermission(context.actor, PERMISSIONS.SCHEDULES_VIEW, {
      businessId,
      locationId: location.id,
    });
  // Monday to Sunday of today's week, plus today for the absence labels.
  const monday = addCalendarDays(
    today,
    -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7),
  );

  const [memberships, transfers, roster] = await Promise.all([
    prisma.businessMembership.findMany({
      where: {
        businessId,
        status: "ACTIVE",
        userId: { in: workers.map((worker) => worker.user.id) },
      },
      select: {
        userId: true,
        businessRole: true,
        locationMemberships: {
          where: { status: "ACTIVE", role: "MANAGER" },
          select: { locationId: true },
        },
      },
    }),
    prisma.workerTransfer.findMany({
      where: {
        businessId,
        workerId: { in: workerIds },
        status: "APPROVED",
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      select: {
        workerId: true,
        endsAt: true,
        destinationLocation: { select: { name: true } },
      },
    }),
    canViewSchedules
      ? loadLocationRoster({
          businessId,
          locationId: location.id,
          workerIds,
          from: fromZonedTime(`${monday}T00:00:00`, timezone),
          to: fromZonedTime(`${addCalendarDays(monday, 7)}T00:00:00`, timezone),
        })
      : null,
  ]);

  const week = roster
    ? workerWeek({ today, timezone, workerIds, ...roster })
    : null;
  const dayEnd = fromZonedTime(
    `${addCalendarDays(today, 1)}T00:00:00`,
    timezone,
  );

  return Object.fromEntries(
    workers.map((worker) => {
      const membership = memberships.find(
        (entry) => entry.userId === worker.user.id,
      );
      const manages = membership?.locationMemberships.some(
        (entry) => !location || entry.locationId === location.id,
      );
      const transfer = transfers.find((entry) => entry.workerId === worker.id);
      const absence = roster?.absences.find(
        (entry) =>
          entry.workerId === worker.id &&
          entry.startsAt < dayEnd &&
          entry.endsAt > dayStart,
      );
      const intervals = week?.get(worker.id)?.today ?? [];
      // An absence ending at midnight belongs to the day before.
      const absentUntil = absence
        ? formatInTimeZone(
            new Date(absence.endsAt.getTime() - 1),
            timezone,
            "d.M.",
          )
        : null;

      const info: WorkerTeamInfo = {
        role:
          membership?.businessRole === "OWNER"
            ? "Vlasnik"
            : manages
              ? "Voditelj"
              : "Djelatnik",
        transfer: transfer
          ? `u ${transfer.destinationLocation.name} do ${formatInTimeZone(transfer.endsAt, timezone, "d.M.")}`
          : null,
        today: !week
          ? null
          : absence
            ? {
                status: "absent",
                label: `${ABSENCE_LABELS[absence.type] ?? "Odsutnost"} do ${absentUntil}`,
              }
            : intervals.length
              ? {
                  status: "working",
                  label: `Radi ${timeLabel(intervals[0]!.start, timezone)}–${timeLabel(intervals.at(-1)!.end, timezone)}`,
                }
              : { status: "off", label: "Ne radi" },
        weekMinutes: week?.get(worker.id)?.weekMinutes ?? null,
      };
      return [worker.id, info];
    }),
  );
}
