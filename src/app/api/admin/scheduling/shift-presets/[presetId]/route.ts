import { Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import { shiftPresetUpdateSchema } from "~/lib/scheduling/contracts";
import {
  findPresetShiftMismatches,
  syncPresetShifts,
} from "~/lib/scheduling/presetShiftSync";

const presetSelect = {
  id: true,
  name: true,
  startsAt: true,
  endsAt: true,
  color: true,
  isActive: true,
  sortOrder: true,
} satisfies Prisma.ShiftPresetSelect;

type RouteContext = { params: Promise<{ presetId: string }> };

function parsePresetId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const presetId = parsePresetId((await context.params).presetId);
  if (!presetId) {
    return NextResponse.json(
      { error: "Neispravan ID predloška." },
      { status: 400 },
    );
  }
  const parsed = shiftPresetUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Predložak smjene nije ispravan.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const { syncFutureShifts, ...presetData } = parsed.data;

  const businessId = access.context.business.id;
  const locationId = access.location.id;
  const today = formatInTimeZone(
    new Date(),
    access.location.timezone,
    "yyyy-MM-dd",
  );
  const todayDate = new Date(`${today}T00:00:00.000Z`);

  try {
    const existing = await prisma.shiftPreset.findFirst({
      where: { id: presetId, businessId, locationId },
      select: { startsAt: true, endsAt: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Predložak smjene nije pronađen." },
        { status: 404 },
      );
    }

    const result = await prisma.$transaction(async (transaction) => {
      await transaction.shiftPreset.update({
        where: { id: presetId },
        data: presetData,
      });

      if (syncFutureShifts) {
        const syncedCount = await syncPresetShifts(transaction, {
          businessId,
          locationId,
          presetId,
          previous: syncFutureShifts,
          next: { startsAt: presetData.startsAt, endsAt: presetData.endsAt },
          today,
        });
        return { syncedCount, outOfSync: null };
      }

      const timesChanged =
        existing.startsAt !== presetData.startsAt ||
        existing.endsAt !== presetData.endsAt;
      if (!timesChanged) return { syncedCount: 0, outOfSync: null };

      const mismatches = await findPresetShiftMismatches(transaction, {
        businessId,
        locationId,
        presetId,
        previous: existing,
        today: todayDate,
      });
      return {
        syncedCount: 0,
        outOfSync: mismatches.length
          ? { previous: existing, shifts: mismatches }
          : null,
      };
    });

    const preset = await prisma.shiftPreset.findUniqueOrThrow({
      where: { id: presetId },
      select: presetSelect,
    });
    return NextResponse.json({ preset, ...result });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Na ovoj lokaciji već postoji smjena s tim nazivom." },
        { status: 409 },
      );
    }
    throw error;
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
  const presetId = parsePresetId((await context.params).presetId);
  if (!presetId) {
    return NextResponse.json(
      { error: "Neispravan ID predloška." },
      { status: 400 },
    );
  }

  const archived = await prisma.shiftPreset.updateMany({
    where: {
      id: presetId,
      businessId: access.context.business.id,
      locationId: access.location.id,
    },
    data: { isActive: false },
  });
  if (!archived.count) {
    return NextResponse.json(
      { error: "Predložak smjene nije pronađen." },
      { status: 404 },
    );
  }
  return NextResponse.json({ archived: true });
}
