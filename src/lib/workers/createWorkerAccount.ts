import type { Prisma } from "@prisma/client";
import { DEFAULT_WORKER_COLOR } from "../colors.ts";

/** Duplicate e-mail is a normal outcome, not a server fault. */
export const WORKER_EMAIL_TAKEN =
  "Ta e-mail adresa već pripada korisničkom računu. Ako je to vaš vlastiti račun, koristite „Dodaj sebe kao djelatnika”.";

/**
 * Opens a worker's account: user, active business membership, worker profile
 * and a HOME assignment at one location. Shared by "create account" and by
 * accepting an e-mailed invitation, so both end in exactly the same state.
 */
export async function createWorkerAccount(
  tx: Prisma.TransactionClient,
  input: {
    businessId: string;
    locationId: string;
    name: string;
    email: string;
    passwordHash: string;
    image?: string | null;
    createdByMembershipId?: string | null;
    /** Set when the address is proven, e.g. by opening an invitation link. */
    emailVerified?: Date;
  },
) {
  const workerRole = await tx.role.findUnique({ where: { name: "WORKER" } });
  if (!workerRole) throw new Error("WORKER role is not configured.");

  const user = await tx.user.create({
    data: {
      name: input.name,
      email: input.email,
      password: input.passwordHash,
      emailVerified: input.emailVerified,
      roleId: workerRole.id,
      // An empty string here makes every avatar request the current
      // document instead of an image.
      image: input.image?.trim() ? input.image.trim() : null,
      memberships: {
        create: {
          businessId: input.businessId,
          roleId: workerRole.id,
          businessRole: "MEMBER",
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      },
      workerProfile: {
        create: { color: DEFAULT_WORKER_COLOR, businessId: input.businessId },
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
  if (!user.workerProfile) throw new Error("Worker profile was not created.");
  await tx.workerLocationAssignment.create({
    data: {
      businessId: input.businessId,
      workerId: user.workerProfile.id,
      locationId: input.locationId,
      kind: "HOME",
      createdByMembershipId: input.createdByMembershipId ?? null,
    },
  });
  return user;
}
