import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { workerProfileSchema } from "~/lib/scheduling/contracts";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";

type Context = { params: Promise<{ workerId: string }> };

export async function PUT(request: NextRequest, context: Context) {
  const access = await requireLocationPermission(
    PERMISSIONS.WORKERS_MANAGE,
    request.nextUrl.searchParams.get("locationId"),
  );
  if (!access.ok) return access.response;
  const workerId = Number((await context.params).workerId);
  if (!Number.isInteger(workerId) || workerId <= 0)
    return NextResponse.json(
      { error: "Neispravan ID djelatnika." },
      { status: 400 },
    );
  const parsed = workerProfileSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      {
        error: "Podaci djelatnika nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );

  const worker = await prisma.worker.findFirst({
    where: {
      id: workerId,
      businessId: access.context.business.id,
      locationAssignments: { some: { locationId: access.location.id } },
    },
    select: {
      userId: true,
      user: {
        select: {
          email: true,
          memberships: {
            where: { businessId: access.context.business.id, status: "ACTIVE" },
            select: {
              businessRole: true,
              locationMemberships: {
                where: { status: "ACTIVE", role: "MANAGER" },
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });
  if (!worker)
    return NextResponse.json(
      { error: "Djelatnik nije pronađen." },
      { status: 404 },
    );
  const targetMembership = worker.user.memberships[0];
  if (
    access.context.actor.businessRole !== "OWNER" &&
    (targetMembership?.businessRole === "OWNER" ||
      (targetMembership?.locationMemberships.length ?? 0) > 0)
  ) {
    return NextResponse.json(
      {
        error:
          "Voditelj ne može uređivati profil vlasnika ili drugog voditelja.",
      },
      { status: 403 },
    );
  }
  const { color, password, phone, bio, email, ...identity } = parsed.data;
  const isOwner = access.context.actor.businessRole === "OWNER";
  const saved = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
    await transaction.worker.update({
      where: { id: workerId },
      data: { color },
    });
    return transaction.user.update({
      where: { id: worker.userId },
      data: {
        ...identity,
        ...(isOwner ? { email } : {}),
        phone: phone || null,
        bio: bio || null,
        ...(password && isOwner
          ? { password: await bcrypt.hash(password, 12) }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        bio: true,
        image: true,
      },
    });
  });
  return NextResponse.json(saved);
}
