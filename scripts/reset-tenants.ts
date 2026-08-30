/**
 * Wipes every tenant and every account so sign-up can be tested from zero.
 *
 *   npm run db:reset-tenants              # dry run: counts only, deletes nothing
 *   npm run db:reset-tenants -- --yes     # actually delete
 *
 * What survives: the `Role` catalog. Registration reads the "ADMIN" row and
 * refuses to create an account when it is missing (see actions/auth/register),
 * so truncating Role would leave a database nobody can sign up to. The three
 * rows are re-asserted at the end, which also repairs a half-wiped database.
 *
 * Deletion is explicit and ordered rather than leaning on `Business` cascades.
 * Booking, Appointment, WorkerTransfer and the waiting-list tables hold
 * RESTRICT references to Location and Worker, and a cascade that reaches the
 * parent before the child trips them, so the order below is the contract.
 */
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/prisma.ts";

const { values } = parseArgs({
  options: { yes: { type: "boolean", default: false } },
});

/** Children first. Every model in the schema except `Role` appears exactly once. */
const DELETION_ORDER = [
  // Booking history and the tokens that point at it.
  ["waitlistOffer", () => prisma.waitlistOffer.deleteMany()],
  ["waitlistEntry", () => prisma.waitlistEntry.deleteMany()],
  ["bookingConfirmationToken", () => prisma.bookingConfirmationToken.deleteMany()],
  ["appointmentOverlapOverride", () => prisma.appointmentOverlapOverride.deleteMany()],
  ["appointment", () => prisma.appointment.deleteMany()],
  ["booking", () => prisma.booking.deleteMany()],

  // Everything hanging off a Worker.
  ["workerTransfer", () => prisma.workerTransfer.deleteMany()],
  ["workerScheduleException", () => prisma.workerScheduleException.deleteMany()],
  ["workerBreak", () => prisma.workerBreak.deleteMany()],
  ["workerShift", () => prisma.workerShift.deleteMany()],
  ["workerLocationServiceSetting", () => prisma.workerLocationServiceSetting.deleteMany()],
  ["workerAvailability", () => prisma.workerAvailability.deleteMany()],
  ["workerService", () => prisma.workerService.deleteMany()],
  ["workerLocationAssignment", () => prisma.workerLocationAssignment.deleteMany()],

  // Everything hanging off a Location.
  ["shiftPreset", () => prisma.shiftPreset.deleteMany()],
  ["permissionOverride", () => prisma.permissionOverride.deleteMany()],
  ["locationMembership", () => prisma.locationMembership.deleteMany()],
  ["locationService", () => prisma.locationService.deleteMany()],
  ["locationClosure", () => prisma.locationClosure.deleteMany()],
  ["locationOpeningHour", () => prisma.locationOpeningHour.deleteMany()],
  ["locationSettings", () => prisma.locationSettings.deleteMany()],

  ["worker", () => prisma.worker.deleteMany()],
  ["location", () => prisma.location.deleteMany()],

  // Everything hanging off a Business.
  ["service", () => prisma.service.deleteMany()],
  ["serviceCategory", () => prisma.serviceCategory.deleteMany()],
  ["client", () => prisma.client.deleteMany()],
  ["businessClosure", () => prisma.businessClosure.deleteMany()],
  ["businessOpeningHour", () => prisma.businessOpeningHour.deleteMany()],
  ["businessSettings", () => prisma.businessSettings.deleteMany()],
  ["subscriptionEvent", () => prisma.subscriptionEvent.deleteMany()],
  ["subscription", () => prisma.subscription.deleteMany()],
  ["businessMembership", () => prisma.businessMembership.deleteMany()],
  ["business", () => prisma.business.deleteMany()],

  // Identity, then the throwaway auth state keyed to it.
  ["session", () => prisma.session.deleteMany()],
  ["account", () => prisma.account.deleteMany()],
  ["user", () => prisma.user.deleteMany()],
  ["verificationToken", () => prisma.verificationToken.deleteMany()],
  ["authThrottle", () => prisma.authThrottle.deleteMany()],
] as const;

/** Matches the catalog the migrations seed. `description` is left alone. */
const ROLES = ["ADMIN", "WORKER", "CUSTOMER"];

function describeTarget() {
  const url = process.env.DATABASE_URL ?? "";
  // Never print credentials; the host is what tells an operator which database
  // they are about to empty, and that is the only part worth showing.
  return url.replace(/:\/\/[^@]*@/, "://***@") || "(DATABASE_URL not set)";
}

async function main() {
  console.log(`target: ${describeTarget()}\n`);

  const businesses = await prisma.business.findMany({
    select: { slug: true, settings: { select: { businessName: true } } },
  });
  const users = await prisma.user.findMany({ select: { email: true } });

  console.log(`businesses (${businesses.length}):`);
  for (const b of businesses) {
    console.log(`  ${b.slug} — ${b.settings?.businessName ?? "(no settings)"}`);
  }
  console.log(`users (${users.length}):`);
  for (const u of users) console.log(`  ${u.email ?? "(no email)"}`);

  if (!values.yes) {
    console.log("\nDry run. Nothing was deleted. Re-run with --yes to proceed.");
    return;
  }

  // One transaction: a partial wipe is worse than no wipe, because the leftover
  // rows are exactly the ones whose parents are gone.
  const results = await prisma.$transaction(
    DELETION_ORDER.map(([, run]) => run()),
  );

  console.log("\ndeleted:");
  DELETION_ORDER.forEach(([name], index) => {
    const count = results[index]?.count ?? 0;
    if (count > 0) console.log(`  ${name.padEnd(30)} ${count}`);
  });

  for (const name of ROLES) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  }
  const kept = await prisma.role.findMany({ select: { name: true } });
  console.log(`\nroles kept: ${kept.map((r) => r.name).join(", ")}`);
  console.log("Done. /registracija will now create the first account and tenant.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
