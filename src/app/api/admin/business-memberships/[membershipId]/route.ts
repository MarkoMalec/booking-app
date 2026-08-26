import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";

type RouteContext = { params: Promise<{ membershipId: string }> };
const schema = z.object({ businessRole: z.enum(["OWNER", "MEMBER"]) }).strict();

export async function PATCH(request: NextRequest, route: RouteContext) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_OWNERSHIP_MANAGE,
  );
  if (!access.ok) return access.response;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Poslovna uloga nije ispravna." },
      { status: 400 },
    );
  }
  const membershipId = (await route.params).membershipId;
  const target = await prisma.businessMembership.findFirst({
    where: { id: membershipId, businessId: access.context.business.id },
    select: {
      id: true,
      businessRole: true,
      role: { select: { name: true } },
      user: { select: { workerProfile: { select: { status: true } } } },
    },
  });
  if (!target) {
    return NextResponse.json({ error: "Član nije pronađen." }, { status: 404 });
  }
  if (
    !["ADMIN", "WORKER"].includes(target.role.name) &&
    target.user.workerProfile?.status !== "ACTIVE"
  ) {
    return NextResponse.json(
      { error: "Klijentu nije moguće dodijeliti vlasničku ulogu." },
      { status: 403 },
    );
  }
  if (
    target.businessRole === "OWNER" &&
    parsed.data.businessRole === "MEMBER"
  ) {
    const ownerCount = await prisma.businessMembership.count({
      where: {
        businessId: access.context.business.id,
        businessRole: "OWNER",
        status: "ACTIVE",
      },
    });
    if (ownerCount <= 1) {
      return NextResponse.json(
        { error: "Poslovanje mora imati barem jednog aktivnog vlasnika." },
        { status: 409 },
      );
    }
  }
  const saved = await prisma.businessMembership.update({
    where: { id: target.id },
    data: { businessRole: parsed.data.businessRole },
  });
  return NextResponse.json(saved);
}
