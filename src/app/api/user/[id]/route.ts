import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;

  const { id } = await params;

  const user = await prisma.user.findFirst({
    where: {
      id,
      memberships: { some: { businessId: access.context.business.id } },
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      bio: true,
      roleId: true,
    },
  });

  return NextResponse.json(user);
}
