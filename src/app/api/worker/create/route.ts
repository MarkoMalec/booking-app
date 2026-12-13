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
import {
  createWorkerAccount,
  WORKER_EMAIL_TAKEN,
} from "~/lib/workers/createWorkerAccount";

const EMAIL_TAKEN = { error: WORKER_EMAIL_TAKEN } as const;

export async function POST(req: NextRequest): Promise<NextResponse> {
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
  const { name, email, image, password, locationId } = parsed.data;

  // Without a locationId the worker joins the location being viewed.
  const access = await requireLocationPermission(
    PERMISSIONS.WORKERS_MANAGE,
    locationId,
  );
  if (!access.ok) return access.response;

  const limited = await planLimitBlock(access.context.business.id, "workers");
  if (limited) return limited;

  // Checked up front so the common case answers 409 with a usable message
  // instead of letting the unique index surface as a 500.
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) return NextResponse.json(EMAIL_TAKEN, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const newUser = await prisma.$transaction((tx) =>
      createWorkerAccount(tx, {
        businessId: access.context.business.id,
        locationId: access.location.id,
        name,
        email,
        passwordHash,
        image,
        createdByMembershipId: access.context.actor.membershipId,
      }),
    );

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
