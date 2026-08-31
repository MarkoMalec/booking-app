import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createWorkerSchema } from "~/lib/scheduling/contracts";
import {
  requireLocationPermission,
  planLimitBlock,
} from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { DEFAULT_WORKER_COLOR } from "~/lib/colors";

/** Duplicate e-mail is a normal outcome, not a server fault. */
const EMAIL_TAKEN = {
  error:
    "Ta e-mail adresa već pripada korisničkom računu. Ako je to vaš vlastiti račun, koristite „Dodaj sebe kao djelatnika”.",
} as const;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const access = await requireLocationPermission(PERMISSIONS.WORKERS_MANAGE);
  if (!access.ok) return access.response;

  const limited = await planLimitBlock(access.context.business.id, "workers");
  if (limited) return limited;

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

  const workerRole = await prisma.role.findUnique({
    where: { name: "WORKER" },
  });
  if (!workerRole) {
    return NextResponse.json(
      { error: "WORKER role is not configured." },
      { status: 500 },
    );
  }

  // Checked up front so the common case answers 409 with a usable message
  // instead of letting the unique index surface as a 500.
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) return NextResponse.json(EMAIL_TAKEN, { status: 409 });

  const hashedPassword = await bcrypt.hash(password, 12);

  try {
    const newUser = await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          roleId: workerRole.id,
          // An empty string here makes every avatar request the current
          // document instead of an image.
          image: image?.trim() ? image.trim() : null,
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
              color: DEFAULT_WORKER_COLOR,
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
    // Someone else may have claimed the address between the check and the write.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(EMAIL_TAKEN, { status: 409 });
    }
    console.error("Worker creation failed:", error);
    return NextResponse.json(
      { error: "Kreiranje djelatnika nije uspjelo." },
      { status: 500 },
    );
  }
}
