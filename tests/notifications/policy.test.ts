import assert from "node:assert/strict";
import test from "node:test";
import {
  isIgnoredFailureReason,
  isReplayable,
  nextAttemptAfter,
  targetKeyOf,
} from "../../src/lib/notifications/policy.ts";

const NOW = Date.UTC(2026, 8, 1, 12, 0, 0);

void test("rules working are not failures", () => {
  assert.equal(isIgnoredFailureReason("DISABLED"), true);
  assert.equal(isIgnoredFailureReason("PLAN_RESTRICTED"), true);
  assert.equal(isIgnoredFailureReason("NO_RECIPIENT"), true);
  assert.equal(isIgnoredFailureReason("SEND_FAILED"), false);
  assert.equal(isIgnoredFailureReason("NOT_CONFIGURED"), false);
});

void test("a hand-written change e-mail is never replayed from stored data", () => {
  assert.equal(
    isReplayable({ kind: "BOOKING_CHANGED", retryable: false }),
    false,
  );
  assert.equal(nextAttemptAfter({ kind: "BOOKING_CHANGED", retryable: false }, 1, NOW), null);
  assert.equal(isReplayable({ kind: "BOOKING_CHANGED" }), true);
});

void test("waiting-list messages are never replayed: their links are hashed", () => {
  for (const kind of ["WAITLIST_JOINED", "WAITLIST_OFFER", "WAITLIST_CLOSED"] as const) {
    assert.equal(isReplayable({ kind }), false);
    assert.equal(nextAttemptAfter({ kind }, 1, NOW), null);
  }
});

void test("reminders are recorded but left to the nightly sweep", () => {
  assert.equal(isReplayable({ kind: "BOOKING_REMINDER" }), true);
  assert.equal(nextAttemptAfter({ kind: "BOOKING_REMINDER" }, 1, NOW), null);
});

void test("backoff widens and then hands over to staff", () => {
  const target = { kind: "BOOKING_CONFIRMED" } as const;
  const minutesFor = (attempts: number) => {
    const next = nextAttemptAfter(target, attempts, NOW);
    return next === null ? null : (next.getTime() - NOW) / 60_000;
  };
  assert.equal(minutesFor(1), 2);
  assert.equal(minutesFor(2), 10);
  assert.equal(minutesFor(3), 60);
  assert.equal(minutesFor(4), 360);
  assert.equal(minutesFor(5), null);
  assert.equal(minutesFor(99), null);
});

void test("one key per undelivered message", () => {
  assert.equal(
    targetKeyOf({ kind: "BOOKING_CONFIRMED", bookingId: "b1" }),
    "BOOKING_CONFIRMED:b1",
  );
  assert.equal(
    targetKeyOf({ kind: "BOOKING_REMINDER", appointmentId: "a1" }),
    "BOOKING_REMINDER:a1",
  );
  // The same booking failing two different ways stays two separate rows.
  assert.notEqual(
    targetKeyOf({ kind: "BOOKING_CONFIRMED", bookingId: "b1" }),
    targetKeyOf({ kind: "BOOKING_CANCELLED", bookingId: "b1" }),
  );
  // Nothing to point staff at means nothing worth recording.
  assert.equal(targetKeyOf({ kind: "BOOKING_CONFIRMED" }), null);
});
