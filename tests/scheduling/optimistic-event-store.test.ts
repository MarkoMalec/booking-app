import assert from "node:assert/strict";
import test from "node:test";
import {
  isAppointmentRealtimeSelfEcho,
  parseAppointmentRealtimeChange,
} from "../../src/lib/realtime/appointmentPayload.js";
import {
  applyPendingEventOverlays,
  mergeVersionedSnapshot,
  upsertVersionedEvent,
} from "../../src/lib/scheduling/optimisticEventStore.js";
import { PerKeyMutationQueue } from "../../src/lib/scheduling/perKeyMutationQueue.js";

type Event = {
  id: string;
  position: number;
  updatedAt: number;
};

const version = (event: Event) => event.updatedAt;

void test("pending local positions remain authoritative over stale server snapshots", () => {
  const oldServerEvent: Event = { id: "a", position: 1, updatedAt: 1 };
  const optimisticEvent: Event = { id: "a", position: 8, updatedAt: 1 };
  const pending = new Map([["a", { sequence: 1, event: optimisticEvent }]]);

  assert.deepEqual(applyPendingEventOverlays([oldServerEvent], pending), [
    optimisticEvent,
  ]);
});

void test("newer canonical events cannot be replaced by an older fetch", () => {
  const canonical: Event = { id: "a", position: 8, updatedAt: 3 };
  const stale: Event = { id: "a", position: 1, updatedAt: 2 };

  assert.deepEqual(upsertVersionedEvent([canonical], stale, version), [
    canonical,
  ]);
  assert.deepEqual(mergeVersionedSnapshot([canonical], [stale], version), [
    canonical,
  ]);
});

void test("pending deletion tombstones prevent refetches from resurrecting events", () => {
  const event: Event = { id: "a", position: 1, updatedAt: 1 };
  const pending = new Map([["a", { sequence: 1, event: null }]]);

  assert.deepEqual(applyPendingEventOverlays([event], pending), []);
});

void test("mutations for one appointment execute sequentially", async () => {
  const queue = new PerKeyMutationQueue();
  const execution: string[] = [];
  let releaseFirst: (() => void) | undefined;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });

  const first = queue.enqueue("appointment-a", async () => {
    execution.push("first:start");
    await firstGate;
    execution.push("first:end");
  });
  const second = queue.enqueue("appointment-a", async () => {
    execution.push("second:start");
  });

  await Promise.resolve();
  assert.deepEqual(execution, ["first:start"]);
  releaseFirst?.();
  await Promise.all([first, second]);
  assert.deepEqual(execution, ["first:start", "first:end", "second:start"]);
});

void test("different appointments do not block one another", async () => {
  const queue = new PerKeyMutationQueue();
  const execution: string[] = [];

  await Promise.all([
    queue.enqueue("appointment-a", async () => execution.push("a")),
    queue.enqueue("appointment-b", async () => execution.push("b")),
  ]);

  assert.deepEqual(new Set(execution), new Set(["a", "b"]));
});

void test("structured realtime payloads are accepted with or without a wrapper", () => {
  const payload = {
    revision: "revision-1",
    changedAt: "2026-08-28T18:00:00.000Z",
    action: "updated" as const,
    appointmentId: "appointment-a",
    sourceClientId: "client-a",
    clientMutationId: "mutation-a",
    appointment: { id: "appointment-a" },
  };

  assert.deepEqual(parseAppointmentRealtimeChange(payload), payload);
  assert.deepEqual(parseAppointmentRealtimeChange({ payload }), payload);
  assert.equal(isAppointmentRealtimeSelfEcho(payload, "client-a"), true);
  assert.equal(isAppointmentRealtimeSelfEcho(payload, "client-b"), false);
  assert.equal(parseAppointmentRealtimeChange({ changedAt: "invalid" }), null);
});
