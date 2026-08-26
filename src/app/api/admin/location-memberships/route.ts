import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { locationMembershipSchema } from "~/lib/organization/contracts";
import { prisma } from "~/lib/prisma";

export async function PUT(request: NextRequest) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;
  const parsed = locationMembershipSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Uloga lokacije nije ispravna.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const [membership, location] = await Promise.all([
    prisma.businessMembership.findFirst({
      where: {
        id: parsed.data.membershipId,
        businessId: access.context.business.id,
        status: "ACTIVE",
      },
      select: {
        id: true,
        businessRole: true,
        role: { select: { name: true } },
        user: {
          select: { workerProfile: { select: { status: true } } },
        },
      },
    }),
    prisma.location.findFirst({
      where: {
        id: parsed.data.locationId,
        businessId: access.context.business.id,
        status: "ACTIVE",
      },
      select: { id: true },
    }),
  ]);
  if (!membership || !location) {
    return NextResponse.json(
      { error: "Član ili lokacija nisu pronađeni." },
      { status: 404 },
    );
  }
  if (
    !["ADMIN", "WORKER"].includes(membership.role.name) &&
    membership.user.workerProfile?.status !== "ACTIVE"
  ) {
    return NextResponse.json(
      { error: "Klijentu nije moguće dodijeliti ulogu voditelja." },
      { status: 403 },
    );
  }
  if (membership.businessRole === "OWNER") {
    return NextResponse.json(
      { error: "Vlasniku nije potrebna dodatna lokacijska uloga." },
      { status: 409 },
    );
  }
  const result = await prisma.$transaction(async (transaction) => {
    await transaction.locationMembership.deleteMany({
      where: {
        businessMembershipId: membership.id,
        locationId: location.id,
      },
    });
    if (!parsed.data.role) return null;
    return transaction.locationMembership.create({
      data: {
        businessId: access.context.business.id,
        businessMembershipId: membership.id,
        locationId: location.id,
        role: parsed.data.role,
        status: "ACTIVE",
      },
    });
  });
  return NextResponse.json({ membership: result });
}
