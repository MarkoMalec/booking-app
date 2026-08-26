import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import {
  planBulkShiftRuleRemoval,
  resolveBulkDeleteRange,
  ruleOccursInBulkDeleteRange,
} from "~/lib/scheduling/bulkShiftDelete";
import { bulkShiftDeleteSchema } from "~/lib/scheduling/contracts";

function databaseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

const shiftSelect = {
  id: true,
  businessId: true,
  locationId: true,
  workerId: true,
  shiftPresetId: true,
  dayOfWeek: true,
  startsAt: true,
  endsAt: true,
  effectiveFrom: true,
  effectiveTo: true,
  recurrenceKind: true,
  recurrenceInterval: true,
  recurrenceAnchor: true,
  isPlannerOverride: true,
  breakMode: true,
  note: true,
  createdAt: true,
  breaks: {
    select: { startsAt: true, endsAt: true, label: true },
    orderBy: { startsAt: "asc" as const },
  },
};

export async function POST(request: NextRequest) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const parsed = bulkShiftDeleteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Postavke skupnog brisanja nisu ispravne.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const workers = parsed.data.workerIds.length
    ? await prisma.worker.findMany({
        where: {
          id: { in: parsed.data.workerIds },
          businessId: access.context.business.id,
          status: "ACTIVE",
          OR: [
            {
              locationAssignments: {
                some: { locationId: access.location.id },
              },
            },
            {
              transfers: {
                some: {
                  destinationLocationId: access.location.id,
                  status: "APPROVED",
                },
              },
            },
          ],
        },
        select: { id: true },
      })
    : [];
  if (
    parsed.data.workerIds.length &&
    workers.length !== parsed.data.workerIds.length
  ) {
    return NextResponse.json(
      { error: "Jedan ili više djelatnika nisu dostupni na ovoj lokaciji." },
      { status: 400 },
    );
  }

  const candidates = await prisma.workerShift.findMany({
    where: {
      businessId: access.context.business.id,
      locationId: access.location.id,
      ...(parsed.data.workerIds.length
        ? { workerId: { in: parsed.data.workerIds } }
        : {}),
      ...(parsed.data.keepPresetIds.length
        ? {
            OR: [
              { shiftPresetId: null },
              { shiftPresetId: { notIn: parsed.data.keepPresetIds } },
            ],
          }
        : {}),
    },
    select: shiftSelect,
  });
  const range = resolveBulkDeleteRange(
    parsed.data.scope,
    parsed.data.referenceDate,
  );
  const matching = candidates.filter((shift) =>
    ruleOccursInBulkDeleteRange(shift, range),
  );
  const affectedWorkerIds = [
    ...new Set(matching.map((shift) => shift.workerId)),
  ];

  if (parsed.data.dryRun || matching.length === 0) {
    return NextResponse.json({
      preview: true,
      matchingRules: matching.length,
      affectedWorkers: affectedWorkerIds.length,
      range,
    });
  }

  let deletedRules = 0;
  let shortenedRules = 0;
  let createdFragments = 0;
  await prisma.$transaction(async (transaction) => {
    for (const workerId of affectedWorkerIds.sort(
      (left, right) => left - right,
    )) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    }

    for (const shift of matching) {
      const removal = planBulkShiftRuleRemoval(shift, range);
      if (removal.kind === "DELETE") {
        await transaction.workerShift.delete({ where: { id: shift.id } });
        deletedRules += 1;
        continue;
      }
      if (removal.kind === "UPDATE_END") {
        await transaction.workerShift.update({
          where: { id: shift.id },
          data: { effectiveTo: databaseDate(removal.effectiveTo) },
        });
        shortenedRules += 1;
        continue;
      }
      if (removal.kind === "UPDATE_START") {
        await transaction.workerShift.update({
          where: { id: shift.id },
          data: { effectiveFrom: databaseDate(removal.effectiveFrom) },
        });
        shortenedRules += 1;
        continue;
      }

      await transaction.workerShift.delete({ where: { id: shift.id } });
      const fragments = [
        {
          effectiveFrom: shift.effectiveFrom,
          effectiveTo: databaseDate(removal.beforeTo),
        },
        {
          effectiveFrom: databaseDate(removal.afterFrom),
          effectiveTo: shift.effectiveTo,
        },
      ];
      for (const fragment of fragments) {
        await transaction.workerShift.create({
          data: {
            businessId: shift.businessId,
            locationId: shift.locationId,
            workerId: shift.workerId,
            shiftPresetId: shift.shiftPresetId,
            dayOfWeek: shift.dayOfWeek,
            startsAt: shift.startsAt,
            endsAt: shift.endsAt,
            effectiveFrom: fragment.effectiveFrom,
            effectiveTo: fragment.effectiveTo,
            recurrenceKind: shift.recurrenceKind,
            recurrenceInterval: shift.recurrenceInterval,
            recurrenceAnchor: shift.recurrenceAnchor,
            isPlannerOverride: shift.isPlannerOverride,
            breakMode: shift.breakMode,
            note: shift.note,
            createdAt: shift.createdAt,
            breaks: shift.breaks.length
              ? {
                  create: shift.breaks.map((entry) => ({
                    businessId: shift.businessId,
                    locationId: shift.locationId,
                    workerId: shift.workerId,
                    dayOfWeek: shift.dayOfWeek,
                    startsAt: entry.startsAt,
                    endsAt: entry.endsAt,
                    label: entry.label,
                  })),
                }
              : undefined,
          },
        });
        createdFragments += 1;
      }
      deletedRules += 1;
    }
  });

  return NextResponse.json({
    preview: false,
    matchingRules: matching.length,
    affectedWorkers: affectedWorkerIds.length,
    deletedRules,
    shortenedRules,
    createdFragments,
    range,
  });
}
