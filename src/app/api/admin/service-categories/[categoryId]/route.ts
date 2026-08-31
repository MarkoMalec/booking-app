import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { serviceCategorySchema } from "~/lib/scheduling/contracts";

type RouteContext = { params: Promise<{ categoryId: string }> };

const NOT_FOUND = { error: "Kategorija nije pronađena." } as const;
const NAME_TAKEN = {
  error: "Kategorija s tim nazivom već postoji.",
} as const;

export async function PATCH(request: NextRequest, context: RouteContext) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const { categoryId } = await context.params;
  const parsed = serviceCategorySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Naziv kategorije nije ispravan." },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.serviceCategory.updateMany({
      where: { id: categoryId, businessId: access.context.business.id },
      data: parsed.data,
    });
    if (!updated.count) return NextResponse.json(NOT_FOUND, { status: 404 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(NAME_TAKEN, { status: 409 });
    }
    throw error;
  }

  const category = await prisma.serviceCategory.findUniqueOrThrow({
    where: { id: categoryId },
    select: { id: true, name: true },
  });
  return NextResponse.json(category);
}

/**
 * Removing a category never removes services: they fall back to
 * "Bez kategorije" so nothing disappears from the catalog or from a booking
 * form that already offers them.
 */
export async function DELETE(_request: NextRequest, context: RouteContext) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const { categoryId } = await context.params;

  const category = await prisma.serviceCategory.findFirst({
    where: { id: categoryId, businessId: access.context.business.id },
    select: { id: true },
  });
  if (!category) return NextResponse.json(NOT_FOUND, { status: 404 });

  const detached = await prisma.$transaction(async (transaction) => {
    const { count } = await transaction.service.updateMany({
      where: {
        categoryId: category.id,
        businessId: access.context.business.id,
      },
      data: { categoryId: null },
    });
    await transaction.serviceCategory.delete({ where: { id: category.id } });
    return count;
  });

  return NextResponse.json({ deleted: true, detachedServices: detached });
}
