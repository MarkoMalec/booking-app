import assert from "node:assert/strict";
import test from "node:test";
import {
  ClientIdentityConflictError,
  normalizeClientEmail,
  normalizeClientPhone,
  upsertClientFromContact,
} from "../../src/lib/clients/clientIdentity.js";

void test("normalizes phone and email before matching a client", () => {
  assert.equal(normalizeClientPhone("+385 (91) 234-5678"), "385912345678");
  assert.equal(normalizeClientEmail("  ANA@Example.COM "), "ana@example.com");
});

void test("a returning booking updates the existing client instead of duplicating it", async () => {
  let updated: Record<string, unknown> | undefined;
  const database = {
    client: {
      findMany: async () => [{ id: "client-1" }],
      update: async (args: { data: Record<string, unknown> }) => {
        updated = args.data;
        return { id: "client-1", ...args.data };
      },
      create: async () => {
        throw new Error("A duplicate client should not be created.");
      },
    },
  };

  const client = await upsertClientFromContact({
    database: database as never,
    businessId: "business-1",
    name: "Ana Horvat",
    phone: "+385 91 234 5678",
  });

  assert.equal(client?.id, "client-1");
  assert.equal(updated?.normalizedPhone, "385912345678");
  assert.equal("email" in (updated ?? {}), false);
});

void test("rejects a booking when phone and email belong to two profiles", async () => {
  const database = {
    client: {
      findMany: async () => [{ id: "phone-client" }, { id: "email-client" }],
    },
  };
  await assert.rejects(
    upsertClientFromContact({
      database: database as never,
      businessId: "business-1",
      name: "Ana Horvat",
      phone: "+385912345678",
      email: "ana@example.com",
    }),
    ClientIdentityConflictError,
  );
});
