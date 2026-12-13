import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { inviteWorkerSchema } from "~/lib/scheduling/contracts";
import {
  planLimitBlock,
  requireLocationPermission,
} from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { WORKER_EMAIL_TAKEN } from "~/lib/workers/createWorkerAccount";
import { issueWorkerInvitation } from "~/lib/workers/invitations";

/** Invites a worker by e-mail; also used to resend a pending invitation. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const parsed = inviteWorkerSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unesite ispravnu e-mail adresu." },
      { status: 400 },
    );
  }
  const { email, name, locationId } = parsed.data;

  const access = await requireLocationPermission(
    PERMISSIONS.WORKERS_MANAGE,
    locationId,
  );
  if (!access.ok) return access.response;

  const limited = await planLimitBlock(access.context.business.id, "workers");
  if (limited) return limited;

  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: WORKER_EMAIL_TAKEN }, { status: 409 });
  }

  const inviter = await prisma.user.findUnique({
    where: { id: access.context.actor.userId },
    select: { name: true, email: true },
  });

  const result = await issueWorkerInvitation({
    businessId: access.context.business.id,
    businessName: access.context.business.name,
    location: access.location,
    email,
    name,
    inviter: {
      membershipId: access.context.actor.membershipId,
      name: inviter?.name ?? inviter?.email ?? "Vaš salon",
    },
  });
  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.reason === "NOT_CONFIGURED"
            ? "Slanje e-maila trenutno nije dostupno. Kreirajte račun izravno."
            : "Pozivnicu nismo uspjeli poslati. Pokušajte ponovno.",
      },
      { status: 502 },
    );
  }
  return NextResponse.json({ email }, { status: 201 });
}
