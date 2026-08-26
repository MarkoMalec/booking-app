import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import {
  shiftAssignmentDeleteSchema,
  shiftAssignmentEditSchema,
} from "~/lib/scheduling/contracts";
import {
  formatScheduleDate,
  isShiftActiveOnDate,
  weekdayForScheduleDate,
} from "~/lib/scheduling/shiftRecurrence";

type RouteContext = { params: Promise<{ assignmentId: string }> };

function parseAssignmentId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function databaseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addScheduleDays(value: string, amount: number): string {
  const date = databaseDate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatScheduleDate(date);
}

const assignmentSelect = {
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

async function getAssignment(
  assignmentId: number,
  businessId: string,
  locationId: string,
) {
  return prisma.workerShift.findFirst({
    where: { id: assignmentId, businessId, locationId },
    select: assignmentSelect,
  });
}

function linkedBreakData(
  assignment: {
    businessId: string;
    locationId: string;
    workerId: number;
    dayOfWeek: number;
  },
  breaks: { startsAt: string; endsAt: string; label?: string | null }[],
) {
  return breaks.map((entry) => {
    const label = entry.label?.trim();
    return {
      businessId: assignment.businessId,
      locationId: assignment.locationId,
      workerId: assignment.workerId,
      dayOfWeek: assignment.dayOfWeek,
      startsAt: entry.startsAt,
      endsAt: entry.endsAt,
      label: label ?? null,
    };
  });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const assignmentId = parseAssignmentId((await context.params).assignmentId);
  if (!assignmentId) {
    return NextResponse.json(
      { error: "Neispravan ID dodjele." },
      { status: 400 },
    );
  }
  const parsed = shiftAssignmentEditSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Promjena smjene nije ispravna.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const assignment = await getAssignment(
    assignmentId,
    access.context.business.id,
    access.location.id,
  );
  if (!assignment) {
    return NextResponse.json(
      { error: "Dodjela smjene nije pronađena." },
      { status: 404 },
    );
  }
  if (!isShiftActiveOnDate(assignment, parsed.data.occurrenceDate)) {
    return NextResponse.json(
      { error: "Odabrana smjena nije aktivna na taj datum." },
      { status: 409 },
    );
  }

  const updatedId = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${assignment.workerId}::integer)`;
    if (parsed.data.scope === "SERIES") {
      await transaction.workerBreak.deleteMany({
        where: { workerShiftId: assignment.id },
      });
      await transaction.workerShift.update({
        where: { id: assignment.id },
        data: {
          startsAt: parsed.data.startsAt,
          endsAt: parsed.data.endsAt,
          note: parsed.data.note || null,
          breakMode: parsed.data.breakMode,
          isPlannerOverride: true,
          createdAt: new Date(),
          breaks:
            parsed.data.breakMode === "CUSTOM"
              ? { create: linkedBreakData(assignment, parsed.data.breaks) }
              : undefined,
        },
      });
      return assignment.id;
    }

    const occurrenceOnly = parsed.data.scope === "OCCURRENCE";
    const created = await transaction.workerShift.create({
      data: {
        businessId: assignment.businessId,
        locationId: assignment.locationId,
        workerId: assignment.workerId,
        shiftPresetId: assignment.shiftPresetId,
        dayOfWeek: occurrenceOnly
          ? weekdayForScheduleDate(parsed.data.occurrenceDate)
          : assignment.dayOfWeek,
        startsAt: parsed.data.startsAt,
        endsAt: parsed.data.endsAt,
        effectiveFrom: databaseDate(parsed.data.occurrenceDate),
        effectiveTo: occurrenceOnly
          ? databaseDate(parsed.data.occurrenceDate)
          : assignment.effectiveTo,
        recurrenceKind: occurrenceOnly ? "WEEKLY" : assignment.recurrenceKind,
        recurrenceInterval: occurrenceOnly ? 1 : assignment.recurrenceInterval,
        recurrenceAnchor: occurrenceOnly
          ? databaseDate(parsed.data.occurrenceDate)
          : assignment.recurrenceAnchor,
        isPlannerOverride: true,
        breakMode: parsed.data.breakMode,
        note: parsed.data.note || null,
        breaks:
          parsed.data.breakMode === "CUSTOM"
            ? { create: linkedBreakData(assignment, parsed.data.breaks) }
            : undefined,
      },
      select: { id: true },
    });
    return created.id;
  });

  return NextResponse.json({ updated: true, assignmentId: updatedId });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const assignmentId = parseAssignmentId((await context.params).assignmentId);
  if (!assignmentId) {
    return NextResponse.json(
      { error: "Neispravan ID dodjele." },
      { status: 400 },
    );
  }
  const parsed = shiftAssignmentDeleteSchema.safeParse({
    occurrenceDate: request.nextUrl.searchParams.get("date"),
    scope: request.nextUrl.searchParams.get("scope"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Način brisanja smjene nije ispravan." },
      { status: 400 },
    );
  }
  const assignment = await getAssignment(
    assignmentId,
    access.context.business.id,
    access.location.id,
  );
  if (!assignment) {
    return NextResponse.json(
      { error: "Dodjela smjene nije pronađena." },
      { status: 404 },
    );
  }
  if (!isShiftActiveOnDate(assignment, parsed.data.occurrenceDate)) {
    return NextResponse.json(
      { error: "Odabrana smjena nije aktivna na taj datum." },
      { status: 409 },
    );
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${assignment.workerId}::integer)`;
    if (parsed.data.scope === "SERIES") {
      await transaction.workerShift.delete({ where: { id: assignment.id } });
      return;
    }

    const from = assignment.effectiveFrom
      ? formatScheduleDate(assignment.effectiveFrom)
      : null;
    const to = assignment.effectiveTo
      ? formatScheduleDate(assignment.effectiveTo)
      : null;
    const date = parsed.data.occurrenceDate;
    if (parsed.data.scope === "FUTURE") {
      if (from && from >= date) {
        await transaction.workerShift.delete({ where: { id: assignment.id } });
      } else {
        await transaction.workerShift.update({
          where: { id: assignment.id },
          data: { effectiveTo: databaseDate(addScheduleDays(date, -1)) },
        });
      }
      return;
    }

    if (from === date && to === date) {
      await transaction.workerShift.delete({ where: { id: assignment.id } });
      return;
    }

    await transaction.workerShift.delete({ where: { id: assignment.id } });
    const createClone = async (
      effectiveFrom: Date | null,
      effectiveTo: Date | null,
    ) => {
      await transaction.workerShift.create({
        data: {
          businessId: assignment.businessId,
          locationId: assignment.locationId,
          workerId: assignment.workerId,
          shiftPresetId: assignment.shiftPresetId,
          dayOfWeek: assignment.dayOfWeek,
          startsAt: assignment.startsAt,
          endsAt: assignment.endsAt,
          effectiveFrom,
          effectiveTo,
          recurrenceKind: assignment.recurrenceKind,
          recurrenceInterval: assignment.recurrenceInterval,
          recurrenceAnchor: assignment.recurrenceAnchor,
          isPlannerOverride: assignment.isPlannerOverride,
          breakMode: assignment.breakMode,
          note: assignment.note,
          createdAt: assignment.createdAt,
          breaks: assignment.breaks.length
            ? { create: linkedBreakData(assignment, assignment.breaks) }
            : undefined,
        },
      });
    };
    if (!from || from < date) {
      await createClone(
        assignment.effectiveFrom,
        databaseDate(addScheduleDays(date, -1)),
      );
    }
    if (!to || to > date) {
      await createClone(
        databaseDate(addScheduleDays(date, 1)),
        assignment.effectiveTo,
      );
    }
  });

  return NextResponse.json({ deleted: true });
}
