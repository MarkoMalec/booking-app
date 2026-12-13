import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { createWorkerAccount } from "../../src/lib/workers/createWorkerAccount.ts";
import { seedTenant, testClient } from "./harness.ts";

/**
 * Accepting an invitation claims it and opens the worker's account in one
 * transaction, so a link works exactly once and leaves the worker at the
 * invited location.
 */
let database: PrismaClient;

before(() => {
  database = testClient();
});

after(async () => {
  await database.$disconnect();
});

const accept = (invitationId: string, fixture: { businessId: string; locationId: string }, email: string) =>
  database.$transaction(async (tx) => {
    const { count } = await tx.workerInvitation.updateMany({
      where: { id: invitationId, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (count === 0) throw new Error("used");
    return createWorkerAccount(tx, {
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      name: "Invited Worker",
      email,
      passwordHash: "x",
      emailVerified: new Date(),
    });
  });

void test("an invitation opens a worker at its location, once", async () => {
  const fixture = await seedTenant(database);
  const email = `invited-${Date.now()}@example.test`;
  const invitation = await database.workerInvitation.create({
    data: {
      businessId: fixture.businessId,
      locationId: fixture.locationId,
      email,
      tokenHash: `hash-${email}`,
      expiresAt: new Date(Date.now() + 60_000),
    },
  });

  const user = await accept(invitation.id, fixture, email);
  assert.ok(user.workerProfile);

  const membership = await database.businessMembership.findFirstOrThrow({
    where: { userId: user.id, businessId: fixture.businessId },
  });
  assert.equal(membership.status, "ACTIVE");
  const assignment = await database.workerLocationAssignment.findFirstOrThrow({
    where: { workerId: user.workerProfile.id },
  });
  assert.equal(assignment.locationId, fixture.locationId);
  assert.equal(assignment.kind, "HOME");

  await assert.rejects(accept(invitation.id, fixture, `again-${email}`), /used/);
  assert.equal(
    await database.user.count({ where: { email: `again-${email}` } }),
    0,
    "a second use rolls back without creating anyone",
  );
});
