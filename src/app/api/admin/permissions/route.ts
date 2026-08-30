import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hasPermission } from "~/lib/authorization/check";
import {
  MANAGER_DELEGABLE_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSIONS,
} from "~/lib/authorization/permissions";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { permissionOverrideSchema } from "~/lib/organization/contracts";
import { prisma } from "~/lib/prisma";

export async function PUT(request: NextRequest) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;
  const parsed = permissionOverrideSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ovlast nije ispravna.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const definition = PERMISSION_CATALOG.find(
    (entry) => entry.key === parsed.data.permission,
  );
  if (!definition || definition.ownerOnly) {
    return NextResponse.json(
      { error: "Ova ovlast se ne može delegirati." },
      { status: 403 },
    );
  }
  const locationId =
    definition.scope === "LOCATION" ? parsed.data.locationId : null;
  if (definition.scope === "LOCATION" && !locationId) {
    return NextResponse.json(
      { error: "Za ovu ovlast obavezno odaberite lokaciju." },
      { status: 400 },
    );
  }
  const target = await prisma.businessMembership.findFirst({
    where: {
      id: parsed.data.granteeMembershipId,
      businessId: context.business.id,
      status: "ACTIVE",
    },
    select: {
      id: true,
      businessRole: true,
      role: { select: { name: true } },
      locationMemberships: {
        where: { status: "ACTIVE" },
        select: { locationId: true, role: true },
      },
      user: {
        select: {
          workerProfile: {
            select: {
              id: true,
              status: true,
              locationAssignments: {
                where: {
                  startsAt: { lte: new Date() },
                  OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
                },
                select: { locationId: true },
              },
            },
          },
        },
      },
    },
  });
  if (!target) {
    return NextResponse.json(
      { error: "Korisnik nije pronađen." },
      { status: 404 },
    );
  }
  if (
    !["ADMIN", "WORKER"].includes(target.role.name) &&
    target.user.workerProfile?.status !== "ACTIVE"
  ) {
    return NextResponse.json(
      { error: "Klijentima se ne dodjeljuju poslovne ovlasti." },
      { status: 403 },
    );
  }
  if (target.businessRole === "OWNER") {
    return NextResponse.json(
      { error: "Ovlasti vlasnika nisu ograničene pojedinačnim iznimkama." },
      { status: 409 },
    );
  }

  const actorIsOwner = context.actor.businessRole === "OWNER";
  if (!actorIsOwner) {
    if (
      !locationId ||
      definition.scope !== "LOCATION" ||
      !MANAGER_DELEGABLE_PERMISSIONS.has(parsed.data.permission) ||
      !hasPermission(context.actor, PERMISSIONS.PERMISSIONS_MANAGE, {
        businessId: context.business.id,
        locationId,
      }) ||
      !hasPermission(context.actor, parsed.data.permission, {
        businessId: context.business.id,
        locationId,
        workerId: context.actor.workerId,
      })
    ) {
      return NextResponse.json(
        { error: "Nemate pravo delegirati ovu ovlast." },
        { status: 403 },
      );
    }
    const targetIsManager = target.locationMemberships.some(
      (membership) => membership.role === "MANAGER",
    );
    const targetAssignedHere =
      target.user.workerProfile?.locationAssignments.some(
        (assignment) => assignment.locationId === locationId,
      );
    if (targetIsManager || !targetAssignedHere) {
      return NextResponse.json(
        {
          error:
            "Voditelj može uređivati samo ovlasti djelatnika svoje lokacije.",
        },
        { status: 403 },
      );
    }
  }

  if (locationId) {
    const locationExists = context.locations.some(
      (location) => location.id === locationId,
    );
    if (!locationExists) {
      return NextResponse.json(
        { error: "Lokacija nije dostupna." },
        { status: 403 },
      );
    }
  }

  const override = await prisma.$transaction(async (transaction) => {
    await transaction.permissionOverride.deleteMany({
      where: {
        businessId: context.business.id,
        granteeMembershipId: target.id,
        locationId,
        permission: parsed.data.permission,
      },
    });
    if (!parsed.data.effect) return null;
    return transaction.permissionOverride.create({
      data: {
        businessId: context.business.id,
        locationId,
        granteeMembershipId: target.id,
        grantedByMembershipId: context.actor.membershipId,
        permission: parsed.data.permission,
        scope: definition.scope,
        effect: parsed.data.effect,
      },
    });
  });
  return NextResponse.json({ override });
}
