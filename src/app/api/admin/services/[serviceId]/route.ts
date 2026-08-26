import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { serviceSchema } from "~/lib/scheduling/contracts";

type Context = { params: Promise<{ serviceId: string }> };

export async function PUT(request: NextRequest, context: Context) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const serviceId = Number((await context.params).serviceId);
  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    return NextResponse.json(
      { error: "Neispravan ID usluge." },
      { status: 400 },
    );
  }

  const parsed = serviceSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Podaci usluge nisu ispravni.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const exists = await prisma.service.count({
    where: { id: serviceId, businessId: access.context.business.id },
  });
  if (!exists)
    return NextResponse.json(
      { error: "Usluga nije pronađena." },
      { status: 404 },
    );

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

  const service = await prisma.service.update({
    where: { id: serviceId },
    data: {
      ...parsed.data,
      description: parsed.data.description || null,
      categoryId: parsed.data.categoryId ?? null,
    },
  });
  return NextResponse.json(service);
}
