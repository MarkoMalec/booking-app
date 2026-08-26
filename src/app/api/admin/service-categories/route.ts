import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { serviceCategorySchema } from "~/lib/scheduling/contracts";

export async function POST(request: NextRequest) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const parsed = serviceCategorySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Naziv kategorije nije ispravan." },
      { status: 400 },
    );
  }
  const category = await prisma.serviceCategory.create({
    data: { ...parsed.data, businessId: access.context.business.id },
  });
  return NextResponse.json(category, { status: 201 });
}
