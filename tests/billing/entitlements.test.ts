import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveEntitlements,
  type SubscriptionSnapshot,
} from "../../src/lib/billing/entitlements.js";

const base: SubscriptionSnapshot = {
  planKey: "demo",
  status: "DEMO",
  locationLimit: null,
  workerLimit: null,
  serviceLimit: null,
  appointmentLimit: null,
  publicBookingEnabled: null,
  emailSendingEnabled: null,
  trialEndsAt: null,
};

void test("a business with no subscription row is treated as a demo", () => {
  const entitlements = resolveEntitlements(null);
  assert.equal(entitlements.isDemo, true);
  assert.equal(entitlements.isPaid, false);
  assert.equal(entitlements.features.publicBooking, false);
  assert.equal(entitlements.features.emailSending, false);
});

void test("a demo cannot reach the outside world but keeps its caps", () => {
  const entitlements = resolveEntitlements(base);
  assert.equal(entitlements.isDemo, true);
  assert.equal(entitlements.features.publicBooking, false);
  assert.equal(entitlements.features.emailSending, false);
  assert.deepEqual(entitlements.limits, {
    locations: 2,
    workers: 5,
    services: 25,
    appointments: 100,
  });
});

void test("a stored paid planKey cannot widen an unactivated account", () => {
  const entitlements = resolveEntitlements({ ...base, planKey: "pro" });
  assert.equal(entitlements.planKey, "demo");
  assert.equal(entitlements.features.publicBooking, false);
  assert.equal(entitlements.limits.locations, 2);
});

void test("activation enables public booking and e-mail", () => {
  const entitlements = resolveEntitlements({
    ...base,
    status: "ACTIVE",
    planKey: "standard",
  });
  assert.equal(entitlements.isPaid, true);
  assert.equal(entitlements.isDemo, false);
  assert.equal(entitlements.features.publicBooking, true);
  assert.equal(entitlements.features.emailSending, true);
  assert.equal(entitlements.limits.locations, 3);
});

void test("past due keeps the business operational", () => {
  const entitlements = resolveEntitlements({
    ...base,
    status: "PAST_DUE",
    planKey: "pro",
  });
  assert.equal(entitlements.isPaid, true);
  assert.equal(entitlements.isPastDue, true);
  assert.equal(entitlements.isReadOnly, false);
  assert.equal(entitlements.features.publicBooking, true);
});

void test("suspension and cancellation are read-only, not merely capped", () => {
  for (const status of ["SUSPENDED", "CANCELED"] as const) {
    const entitlements = resolveEntitlements({
      ...base,
      status,
      planKey: "pro",
    });
    assert.equal(entitlements.isReadOnly, true, status);
    assert.equal(entitlements.isDemo, false, status);
    assert.equal(entitlements.features.publicBooking, false, status);
    assert.equal(entitlements.features.emailSending, false, status);
  }
});

void test("per-business overrides beat the plan, including opting a demo in", () => {
  const entitlements = resolveEntitlements({
    ...base,
    locationLimit: 7,
    publicBookingEnabled: true,
  });
  assert.equal(entitlements.limits.locations, 7);
  assert.equal(entitlements.features.publicBooking, true);
  // Untouched caps still come from the plan.
  assert.equal(entitlements.limits.workers, 5);
});

void test("an override cannot unfreeze a suspended business", () => {
  const entitlements = resolveEntitlements({
    ...base,
    status: "SUSPENDED",
    publicBookingEnabled: true,
    emailSendingEnabled: true,
  });
  assert.equal(entitlements.features.publicBooking, false);
  assert.equal(entitlements.features.emailSending, false);
});

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2026-08-30T12:00:00.000Z");

void test("a live trial gets the real plan, without counting as revenue", () => {
  const entitlements = resolveEntitlements(
    {
      ...base,
      status: "TRIAL",
      planKey: "standard",
      trialEndsAt: new Date(NOW.getTime() + 24 * HOUR),
    },
    NOW,
  );
  assert.equal(entitlements.isTrial, true);
  assert.equal(entitlements.isDemo, false);
  // A trial is entitled but is not a sale; revenue reporting must not count it.
  assert.equal(entitlements.isPaid, false);
  assert.equal(entitlements.features.publicBooking, true);
  assert.equal(entitlements.features.emailSending, true);
  assert.equal(entitlements.limits.locations, 3);
});

void test("a lapsed trial falls back to demo with nothing having to run", () => {
  const entitlements = resolveEntitlements(
    {
      ...base,
      status: "TRIAL",
      planKey: "pro",
      trialEndsAt: new Date(NOW.getTime() - 1),
    },
    NOW,
  );
  assert.equal(entitlements.isTrial, false);
  assert.equal(entitlements.isDemo, true);
  assert.equal(entitlements.planKey, "demo");
  assert.equal(entitlements.features.publicBooking, false);
  assert.equal(entitlements.features.emailSending, false);
  assert.equal(entitlements.limits.workers, 5);
});

void test("a trial with no end date is over, not unlimited", () => {
  const entitlements = resolveEntitlements(
    { ...base, status: "TRIAL", planKey: "pro", trialEndsAt: null },
    NOW,
  );
  assert.equal(entitlements.isDemo, true);
  assert.equal(entitlements.features.publicBooking, false);
});

void test("trialEndsAt is only reported while the trial is live", () => {
  const live = resolveEntitlements(
    {
      ...base,
      status: "TRIAL",
      planKey: "starter",
      trialEndsAt: new Date(NOW.getTime() + HOUR),
    },
    NOW,
  );
  assert.equal(
    live.trialEndsAt?.toISOString(),
    new Date(NOW.getTime() + HOUR).toISOString(),
  );

  const activated = resolveEntitlements(
    {
      ...base,
      status: "ACTIVE",
      planKey: "starter",
      trialEndsAt: new Date(NOW.getTime() + HOUR),
    },
    NOW,
  );
  assert.equal(activated.trialEndsAt, null);
});

void test("suspending a business mid-trial freezes it", () => {
  const entitlements = resolveEntitlements(
    {
      ...base,
      status: "SUSPENDED",
      planKey: "pro",
      trialEndsAt: new Date(NOW.getTime() + 24 * HOUR),
    },
    NOW,
  );
  assert.equal(entitlements.isReadOnly, true);
  assert.equal(entitlements.isTrial, false);
  assert.equal(entitlements.features.publicBooking, false);
});
