import assert from "node:assert/strict";
import test from "node:test";
import { archiveClients } from "../../src/lib/clients/archive.js";
import {
  contactChoices,
  mergeClients,
  mergedNotesText,
  orderedForMerge,
  suggestSurvivorId,
  suggestedContact,
  type MergeableClient,
} from "../../src/lib/clients/merge.js";

function client(
  overrides: Partial<MergeableClient> & Pick<MergeableClient, "id">,
): MergeableClient {
  return {
    name: "Ana Horvat",
    phone: null,
    email: null,
    notes: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    appointmentCount: 0,
    ...overrides,
  };
}

void test("the profile carrying the most history is the one suggested to keep", () => {
  const clients = [
    client({ id: "new", appointmentCount: 1 }),
    client({ id: "regular", appointmentCount: 12 }),
  ];
  assert.equal(suggestSurvivorId(clients), "regular");
});

void test("equally used profiles fall back to the longest-standing one", () => {
  const clients = [
    client({
      id: "younger",
      appointmentCount: 3,
      createdAt: new Date("2026-05-01T00:00:00.000Z"),
    }),
    client({
      id: "older",
      appointmentCount: 3,
      createdAt: new Date("2024-05-01T00:00:00.000Z"),
    }),
  ];
  assert.equal(suggestSurvivorId(clients), "older");
});

void test("merge order is the survivor first, then oldest duplicate first", () => {
  const clients = [
    client({ id: "c", createdAt: new Date("2026-03-01T00:00:00.000Z") }),
    client({ id: "a", createdAt: new Date("2026-01-01T00:00:00.000Z") }),
    client({ id: "b", createdAt: new Date("2026-02-01T00:00:00.000Z") }),
  ];
  assert.deepEqual(
    orderedForMerge(clients, "c").map((entry) => entry.id),
    ["c", "a", "b"],
  );
});

void test("a phone-only and an e-mail-only profile fill each other's blanks", () => {
  const clients = [
    client({ id: "phone-only", phone: "+385 91 234 5678" }),
    client({ id: "email-only", email: "ana@example.com" }),
  ];
  assert.deepEqual(suggestedContact(clients, "phone-only"), {
    name: "Ana Horvat",
    phone: "+385 91 234 5678",
    email: "ana@example.com",
  });
});

void test("the survivor's own contact details win over a duplicate's", () => {
  const clients = [
    client({ id: "keep", phone: "0912345678" }),
    client({ id: "drop", phone: "0997654321" }),
  ];
  assert.equal(suggestedContact(clients, "keep").phone, "0912345678");
  assert.equal(suggestedContact(clients, "drop").phone, "0997654321");
});

void test("the same number written two ways is one choice, not two", () => {
  const clients = [
    client({ id: "keep", phone: "+385 (91) 234-5678" }),
    client({ id: "drop", phone: "385912345678" }),
  ];
  const choices = contactChoices(clients, "keep");
  assert.equal(choices.phone.length, 1);
  assert.deepEqual(choices.phone[0]?.clientIds, ["keep", "drop"]);
  assert.equal(choices.phone[0]?.value, "+385 (91) 234-5678");
});

void test("every distinct value stays on offer, in merge order", () => {
  const clients = [
    client({ id: "keep", name: "Ana Horvat", email: "ana@example.com" }),
    client({ id: "drop", name: "ana horvat maric", email: "ANA@example.com" }),
  ];
  const choices = contactChoices(clients, "keep");
  assert.deepEqual(
    choices.name.map((choice) => choice.value),
    ["Ana Horvat", "ana horvat maric"],
  );
  // Case is not a difference an e-mail address has.
  assert.equal(choices.email.length, 1);
});

void test("duplicated notes are appended under the profile they came from", () => {
  const merged = mergedNotesText(
    { notes: "Voli gel lak." },
    [
      { name: "Ana H.", notes: "Alergična na aceton." },
      { name: "Ana Horvat", notes: null },
    ],
  );
  assert.equal(
    merged,
    'Voli gel lak.\n\n— Spojeno s profilom „Ana H.” —\nAlergična na aceton.',
  );
});

void test("nothing to merge leaves the notes empty rather than blank-headed", () => {
  assert.equal(mergedNotesText({ notes: null }, [{ name: "Ana", notes: "" }]), null);
});

type Call = { model: string; method: string; args: unknown };

/** A row changing hands, as opposed to one being re-addressed in place. */
function isReassignment(call: Call) {
  return (
    call.method === "updateMany" &&
    typeof (call.args as { data?: { clientId?: unknown } }).data?.clientId ===
      "string"
  );
}

function fakeDatabase(calls: Call[], openWaitlistEntryIds: string[] = []) {
  const record =
    (model: string, method: string, result: unknown) => (args: unknown) => {
      calls.push({ model, method, args });
      return Promise.resolve(result);
    };
  return {
    appointment: { updateMany: record("appointment", "updateMany", { count: 4 }) },
    booking: { updateMany: record("booking", "updateMany", { count: 2 }) },
    waitlistEntry: {
      updateMany: record("waitlistEntry", "updateMany", { count: 1 }),
      findMany: record(
        "waitlistEntry",
        "findMany",
        openWaitlistEntryIds.map((id) => ({ id })),
      ),
    },
    waitlistOffer: {
      updateMany: record("waitlistOffer", "updateMany", { count: 1 }),
    },
    client: {
      updateMany: record("client", "updateMany", { count: 1 }),
      update: record("client", "update", { id: "keep" }),
    },
  };
}

void test("a merge moves every kind of history onto the surviving profile", async () => {
  const calls: Call[] = [];
  const result = await mergeClients({
    database: fakeDatabase(calls) as never,
    businessId: "business-1",
    survivorId: "keep",
    loserIds: ["drop-1", "drop-2"],
    moveHistory: true,
    contact: { name: "Ana Horvat", phone: "0912345678", email: null },
    notes: "Voli gel lak.",
    now: new Date("2026-08-30T10:00:00.000Z"),
  });

  assert.deepEqual(result, {
    appointments: 4,
    bookings: 2,
    waitlistEntries: 1,
    archived: 1,
  });
  const moved = calls.filter((call) => isReassignment(call));
  assert.deepEqual(
    moved.map((call) => call.model),
    ["appointment", "booking", "waitlistEntry"],
  );
  for (const call of moved) {
    assert.deepEqual(call.args, {
      where: { clientId: { in: ["drop-1", "drop-2"] }, businessId: "business-1" },
      data: { clientId: "keep" },
    });
  }
});

void test("a merge re-addresses what has not happened yet, and only that", async () => {
  const calls: Call[] = [];
  const now = new Date("2026-08-30T10:00:00.000Z");
  await mergeClients({
    database: fakeDatabase(calls) as never,
    businessId: "business-1",
    survivorId: "keep",
    loserIds: ["drop"],
    moveHistory: true,
    contact: { name: "Ana Horvat", phone: "0912345678", email: "ana@example.com" },
    notes: null,
    now,
  });

  const refreshed = calls.filter(
    (call) =>
      call.method === "updateMany" &&
      (call.args as { data: Record<string, unknown> }).data.name ===
        "Ana Horvat",
  );
  assert.deepEqual(
    refreshed.map((call) => call.model),
    ["appointment", "booking", "waitlistEntry"],
  );
  for (const call of refreshed) {
    assert.deepEqual((call.args as { data: unknown }).data, {
      name: "Ana Horvat",
      phone: "0912345678",
      email: "ana@example.com",
    });
  }
  assert.deepEqual((refreshed[0]?.args as { where: unknown }).where, {
    clientId: "keep",
    businessId: "business-1",
    startTime: { gte: now },
    status: { notIn: ["CANCELLED_CLIENT", "CANCELLED_SALON"] },
  });
  assert.deepEqual((refreshed[2]?.args as { where: unknown }).where, {
    clientId: "keep",
    businessId: "business-1",
    status: { in: ["ACTIVE", "OFFERED"] },
  });
});

void test("a merged profile without a phone leaves the booked phone alone", async () => {
  const calls: Call[] = [];
  await mergeClients({
    database: fakeDatabase(calls) as never,
    businessId: "business-1",
    survivorId: "keep",
    loserIds: ["drop"],
    moveHistory: true,
    contact: { name: "Ana Horvat", phone: null, email: "ana@example.com" },
    notes: null,
    now: new Date("2026-08-30T10:00:00.000Z"),
  });

  const refreshed = calls.find(
    (call) =>
      call.model === "appointment" &&
      (call.args as { data: Record<string, unknown> }).data.name ===
        "Ana Horvat",
  );
  // `phone` is required on a visit; blanking it would break the record.
  assert.deepEqual((refreshed?.args as { data: unknown }).data, {
    name: "Ana Horvat",
    email: "ana@example.com",
  });
});

void test("duplicates release their phone and e-mail before the survivor claims them", async () => {
  const calls: Call[] = [];
  await mergeClients({
    database: fakeDatabase(calls) as never,
    businessId: "business-1",
    survivorId: "keep",
    loserIds: ["drop"],
    moveHistory: true,
    // The number the archived duplicate was holding.
    contact: { name: "Ana Horvat", phone: "0997654321", email: null },
    notes: null,
    now: new Date("2026-08-30T10:00:00.000Z"),
  });

  const archive = calls.findIndex(
    (call) => call.model === "client" && call.method === "updateMany",
  );
  const update = calls.findIndex(
    (call) => call.model === "client" && call.method === "update",
  );
  assert.ok(archive >= 0 && update > archive);
  assert.deepEqual(calls[archive]?.args, {
    where: { id: { in: ["drop"] }, businessId: "business-1", deletedAt: null },
    data: {
      deletedAt: new Date("2026-08-30T10:00:00.000Z"),
      normalizedPhone: null,
      normalizedEmail: null,
      mergedIntoId: "keep",
    },
  });
  assert.deepEqual((calls[update]?.args as { data: unknown }).data, {
    name: "Ana Horvat",
    phone: "0997654321",
    normalizedPhone: "0997654321",
    email: null,
    normalizedEmail: null,
    notes: null,
  });
});

void test("declining to move history still archives the duplicates", async () => {
  const calls: Call[] = [];
  const result = await mergeClients({
    database: fakeDatabase(calls) as never,
    businessId: "business-1",
    survivorId: "keep",
    loserIds: ["drop"],
    moveHistory: false,
    contact: { name: "Ana Horvat", phone: "0912345678", email: null },
    notes: null,
    now: new Date("2026-08-30T10:00:00.000Z"),
  });

  assert.deepEqual(result, {
    appointments: 0,
    bookings: 0,
    waitlistEntries: 0,
    archived: 1,
  });
  assert.equal(calls.some((call) => isReassignment(call)), false);
  assert.ok(
    calls.some((call) => call.model === "client" && call.method === "updateMany"),
  );
});

void test("archiving a client cancels their waiting-list requests and releases held slots", async () => {
  const calls: Call[] = [];
  await archiveClients({
    database: fakeDatabase(calls, ["entry-1"]) as never,
    businessId: "business-1",
    clientIds: ["drop"],
    now: new Date("2026-08-30T10:00:00.000Z"),
    reason: "Klijent je arhiviran.",
  });

  const cancelled = calls.find(
    (call) => call.model === "waitlistEntry" && call.method === "updateMany",
  );
  assert.deepEqual(cancelled?.args, {
    where: { id: { in: ["entry-1"] } },
    data: {
      status: "CANCELLED",
      closedAt: new Date("2026-08-30T10:00:00.000Z"),
      closedReason: "Klijent je arhiviran.",
    },
  });
  const released = calls.find((call) => call.model === "waitlistOffer");
  assert.deepEqual(released?.args, {
    where: { entryId: { in: ["entry-1"] }, status: "PENDING" },
    data: {
      status: "EXPIRED",
      holdsSlot: false,
      respondedAt: new Date("2026-08-30T10:00:00.000Z"),
    },
  });
});

void test("archiving nothing touches nothing", async () => {
  const calls: Call[] = [];
  const archived = await archiveClients({
    database: fakeDatabase(calls) as never,
    businessId: "business-1",
    clientIds: [],
    now: new Date(),
    reason: "Klijent je arhiviran.",
  });
  assert.equal(archived, 0);
  assert.equal(calls.length, 0);
});
