import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import { shiftPresetSchema } from "~/lib/scheduling/contracts";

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
  const parsed = shiftPresetSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Predložak smjene nije ispravan.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.shiftPreset.updateMany({
      where: {
        id: presetId,
        businessId: access.context.business.id,
        locationId: access.location.id,
      },
      data: parsed.data,
    });
    if (!updated.count) {
      return NextResponse.json(
        { error: "Predložak smjene nije pronađen." },
        { status: 404 },
      );
    }
    const preset = await prisma.shiftPreset.findUniqueOrThrow({
      where: { id: presetId },
      select: presetSelect,
    });
    return NextResponse.json({ preset });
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
