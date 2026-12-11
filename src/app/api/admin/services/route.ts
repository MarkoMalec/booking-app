import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { normalizeHexColor, pickServiceColor } from "~/lib/colors";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  requireBusinessPermission,
  planLimitBlock,
} from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { serviceSchema } from "~/lib/scheduling/contracts";

export async function POST(request: NextRequest) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;

  const limited = await planLimitBlock(access.context.business.id, "services");
  if (limited) return limited;

  const parsed = serviceSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Podaci usluge nisu ispravni.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (parsed.data.categoryId) {
    const categoryExists = await prisma.serviceCategory.count({
      where: {
        id: parsed.data.categoryId,
        businessId: access.context.business.id,
      },
    });
    if (!categoryExists) {
      return NextResponse.json(
        { error: "Kategorija nije pronađena." },
        { status: 400 },
      );
    }
  }

  const service = await prisma.$transaction(async (transaction) => {
    // Left unsaid, the colour is chosen rather than defaulted: a catalog where
    // every service is the same blue tells the board nothing, so a new service
    // takes whichever palette colour this business has used least.
    const color =
      parsed.data.color ??
      pickServiceColor(
        (
          await transaction.service.findMany({
            where: { businessId: access.context.business.id },
            select: { color: true },
          })
        ).map((service) => service.color),
      );
    const created = await transaction.service.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        duration: parsed.data.duration,
        price: parsed.data.price,
        color: normalizeHexColor(color),
        // A brand-new service has nothing in the book yet, so
        // `applyToFutureAppointments` has nothing to apply to.
        unattendedOffsetMinutes: parsed.data.unattendedOffsetMinutes,
        unattendedDurationMinutes: parsed.data.unattendedDurationMinutes,
        businessId: access.context.business.id,
        categoryId: parsed.data.categoryId ?? null,
      },
    });
    const locations = await transaction.location.findMany({
      where: { businessId: access.context.business.id, status: "ACTIVE" },
      select: { id: true },
    });
    if (locations.length) {
      await transaction.locationService.createMany({
        data: locations.map((location) => ({
          businessId: access.context.business.id,
          locationId: location.id,
          serviceId: created.id,
        })),
      });
    }
    return created;
  });
  return NextResponse.json(service, { status: 201 });
}
