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

export async function GET() {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;

  const presets = await prisma.shiftPreset.findMany({
    where: {
      businessId: access.context.business.id,
      locationId: access.location.id,
    },
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: presetSelect,
  });
  return NextResponse.json({ presets });
}

export async function POST(request: NextRequest) {
  const access = await requireLocationPermission(PERMISSIONS.SCHEDULES_MANAGE);
  if (!access.ok) return access.response;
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
    const preset = await prisma.shiftPreset.create({
      data: {
        ...parsed.data,
        businessId: access.context.business.id,
        locationId: access.location.id,
      },
      select: presetSelect,
    });
    return NextResponse.json({ preset }, { status: 201 });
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
