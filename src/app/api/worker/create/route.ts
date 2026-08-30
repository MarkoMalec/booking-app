import bcrypt from "bcryptjs";
import { prisma, handlePrismaError } from "~/lib/prisma";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createWorkerSchema } from "~/lib/scheduling/contracts";
import { requireLocationPermission, planLimitBlock } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const access = await requireLocationPermission(PERMISSIONS.WORKERS_MANAGE);
  if (!access.ok) return access.response;

  const limited = await planLimitBlock(access.context.business.id, "workers");
  if (limited) return limited;

  try {
    const parsed = createWorkerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Podaci djelatnika nisu ispravni.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }
    const { name, email, image, password } = parsed.data;

    const hashedPassword = await bcrypt.hash(password, 12);

    const workerRole = await prisma.role.findUnique({
      where: { name: "WORKER" },
    });
    if (!workerRole) {
      return NextResponse.json(
        { error: "WORKER role is not configured." },
        { status: 500 },
      );
    }

    const newUser = await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          roleId: workerRole.id,
          image,
          memberships: {
            create: {
              businessId: access.context.business.id,
              roleId: workerRole.id,
              businessRole: "MEMBER",
              status: "ACTIVE",
              joinedAt: new Date(),
            },
          },
          workerProfile: {
            create: {
              color: "#000",
              businessId: access.context.business.id,
            },
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          roleId: true,
          workerProfile: { select: { id: true } },
        },
      });
      if (!user.workerProfile)
        throw new Error("Worker profile was not created.");
      await transaction.workerLocationAssignment.create({
        data: {
          businessId: access.context.business.id,
          workerId: user.workerProfile.id,
          locationId: access.location.id,
          kind: "HOME",
          createdByMembershipId: access.context.actor.membershipId,
        },
      });
      return user;
    });

    return NextResponse.json(
      { user: newUser, message: "Djelatnik je uspješno kreiran." },
      { status: 201 },
    );
  } catch (error) {
    handlePrismaError(error);

    return NextResponse.json(
      { error: "Kreiranje djelatnika nije uspjelo." },
      { status: 500 },
    );
  }
}
