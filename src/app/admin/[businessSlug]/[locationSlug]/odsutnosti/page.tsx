import { notFound } from "next/navigation";
import {
  AbsenceOverview,
  type AbsenceRecord,
  type AbsenceType,
} from "~/components/admin/absences/AbsenceOverview";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

const ABSENCE_TYPES = new Set<AbsenceType>([
  "VACATION",
  "SICKNESS",
  "TIME_OFF",
  "TRAINING",
]);

export default async function AbsencesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; workerId?: string; year?: string }>;
}) {
  const context = await getDashboardPageContext();
  const params = await searchParams;
  const candidateLocations = context.activeLocation
    ? [context.activeLocation]
    : context.locations;
  const visibleLocations = candidateLocations.filter((location) =>
    hasPermission(context.actor, PERMISSIONS.SCHEDULES_VIEW, {
      businessId: context.business.id,
      locationId: location.id,
    }),
  );
  if (!visibleLocations.length) notFound();

  const visibleLocationIds = visibleLocations.map((location) => location.id);
  const currentYear = new Date().getUTCFullYear();
  const requestedYear = Number(params.year);
  const selectedYear =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2000 &&
    requestedYear <= 2100
      ? requestedYear
      : currentYear;
  const rangeStart = new Date(Date.UTC(selectedYear, 0, 1));
  const rangeEnd = new Date(Date.UTC(selectedYear + 1, 0, 1));
  const manageableLocationIds = visibleLocations
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.SCHEDULES_MANAGE, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    )
    .map((location) => location.id);
  const workerLocationScope = {
    OR: [
      {
        locationAssignments: {
          some: {
            locationId: { in: visibleLocationIds },
            startsAt: { lte: new Date() },
            OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
          },
        },
      },
      {
        transfers: {
          some: {
            destinationLocationId: { in: visibleLocationIds },
            status: "APPROVED" as const,
            endsAt: { gt: new Date() },
          },
        },
      },
    ],
  };

  const [absenceRows, workerRows, absenceBounds] = await Promise.all([
    prisma.workerScheduleException.findMany({
      relationLoadStrategy: "join",
      where: {
        businessId: context.business.id,
        locationId: { in: visibleLocationIds },
        startsAt: { lt: rangeEnd },
        endsAt: { gte: rangeStart },
      },
      orderBy: { startsAt: "asc" },
      include: {
        worker: {
          select: {
            color: true,
            user: { select: { id: true, name: true, image: true } },
          },
        },
        location: { select: { id: true, name: true, timezone: true } },
      },
    }),
    prisma.worker.findMany({
      relationLoadStrategy: "join",
      where: {
        businessId: context.business.id,
        status: "ACTIVE",
        ...workerLocationScope,
      },
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        color: true,
        user: { select: { id: true, name: true, image: true } },
        locationAssignments: {
          where: {
            locationId: { in: visibleLocationIds },
            startsAt: { lte: new Date() },
            OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
          },
          select: { locationId: true },
        },
        transfers: {
          where: {
            destinationLocationId: { in: visibleLocationIds },
            status: "APPROVED",
            endsAt: { gt: new Date() },
          },
          select: { destinationLocationId: true },
        },
      },
    }),
    prisma.workerScheduleException.aggregate({
      where: {
        businessId: context.business.id,
        locationId: { in: visibleLocationIds },
      },
      _min: { startsAt: true },
      _max: { endsAt: true },
    }),
  ]);

  const firstYear =
    absenceBounds._min.startsAt?.getUTCFullYear() ?? currentYear;
  const lastYear = absenceBounds._max.endsAt?.getUTCFullYear() ?? currentYear;
  const availableYears = Array.from(
    { length: Math.max(1, lastYear - firstYear + 1) },
    (_, index) => lastYear - index,
  );
  if (!availableYears.includes(selectedYear))
    availableYears.unshift(selectedYear);

  const requestedType = params.type?.toUpperCase();
  const initialType =
    requestedType && ABSENCE_TYPES.has(requestedType as AbsenceType)
      ? (requestedType as AbsenceType)
      : "ALL";
  const initialWorkerId = workerRows.some(
    (worker) => String(worker.id) === params.workerId,
  )
    ? params.workerId!
    : "ALL";

  return (
    <AbsenceOverview
      key={`${initialType}:${initialWorkerId}:${selectedYear}`}
      initialAbsences={
        absenceRows.map((absence) => ({
          ...absence,
          startsAt: absence.startsAt.toISOString(),
          endsAt: absence.endsAt.toISOString(),
        })) as AbsenceRecord[]
      }
      workers={workerRows.map((worker) => ({
        id: worker.id,
        userId: worker.user.id,
        name: worker.user.name ?? `Djelatnik ${worker.id}`,
        image: worker.user.image,
        color: worker.color,
        locationIds: [
          ...new Set([
            ...worker.locationAssignments.map((entry) => entry.locationId),
            ...worker.transfers.map((entry) => entry.destinationLocationId),
          ]),
        ],
      }))}
      locations={visibleLocations.map((location) => ({
        id: location.id,
        name: location.name,
        timezone: location.timezone,
      }))}
      activeLocationId={context.activeLocation?.id ?? null}
      canManageLocationIds={manageableLocationIds}
      initialType={initialType}
      initialWorkerId={initialWorkerId}
      initialYear={selectedYear}
      availableYears={availableYears}
    />
  );
}

export const dynamic = "force-dynamic";
