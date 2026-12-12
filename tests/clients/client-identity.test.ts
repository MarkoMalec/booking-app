import assert from "node:assert/strict";
import test from "node:test";
import {
  ClientIdentityConflictError,
  normalizeClientEmail,
  normalizeClientPhone,
  upsertClientFromContact,
  visitContact,
} from "../../src/lib/clients/clientIdentity.js";

void test("normalizes phone and email before matching a client", () => {
  assert.equal(normalizeClientPhone("+385 (91) 234-5678"), "385912345678");
  assert.equal(normalizeClientEmail("  ANA@Example.COM "), "ana@example.com");
});

void test("a returning contact keeps the profile's name and only fills missing details", async () => {
  let updated: Record<string, unknown> | undefined;
  const profile = {
    id: "client-1",
    name: "Ana Horvat",
    phone: "+385 91 234 5678",
    normalizedPhone: "385912345678",
    email: null,
    normalizedEmail: null,
  };
  const database = {
    client: {
      findMany: async () => [profile],
      update: async (args: { data: Record<string, unknown> }) => {
        updated = args.data;
        return { ...profile, ...args.data };
      },
      create: async () => {
        throw new Error("A duplicate client should not be created.");
      },
    },
  };

  const client = await upsertClientFromContact({
    database: database as never,
    businessId: "business-1",
    name: "Anica",
    phone: "0912345678",
    email: "Ana@Example.com",
  });

  assert.equal(client?.id, "client-1");
  assert.equal(client?.name, "Ana Horvat");
  assert.deepEqual(updated, {
    email: "Ana@Example.com",
    normalizedEmail: "ana@example.com",
  });
});

void test("a returning contact with nothing new leaves the profile untouched", async () => {
  const profile = {
    id: "client-1",
    name: "Ana",
    normalizedPhone: "385912345678",
  };
  const database = {
    client: {
      findMany: async () => [profile],
      update: async () => {
        throw new Error("Nothing should be written.");
      },
    },
  };
  const client = await upsertClientFromContact({
    database: database as never,
    businessId: "business-1",
    name: "Someone else",
    phone: "+385912345678",
  });
  assert.equal(client, profile);
});

void test("a visit keeps the typed contact and borrows only gaps from the profile", () => {
  assert.deepEqual(
    visitContact(
      { name: " Anica ", phone: "091", email: "" },
      { name: "Ana Horvat", phone: "385", email: "ana@example.com" },
    ),
    { name: "Anica", phone: "091", email: "ana@example.com" },
  );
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
