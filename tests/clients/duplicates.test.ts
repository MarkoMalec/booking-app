import assert from "node:assert/strict";
import test from "node:test";
import { duplicateClientGroups } from "../../src/lib/clients/duplicates.ts";

void test("finds the same name and the same number with a country code", () => {
  const groups = duplicateClientGroups([
    { id: "a", name: "Ana Kovač", normalizedPhone: "385912345678" },
    { id: "b", name: "ana  kovac", normalizedPhone: null },
    { id: "c", name: "Maja Šimić", normalizedPhone: "0912345678" },
    { id: "d", name: "Iva Grgić", normalizedPhone: "0981112222" },
  ]);
  assert.deepEqual(
    groups.map((group) => [group.reason, group.clients.map((c) => c.id)]),
    [
      ["isti telefon", ["a", "c"]],
      ["isto ime", ["a", "b"]],
    ],
  );
});

void test("a set found by both rules is listed once", () => {
  const groups = duplicateClientGroups([
    { id: "a", name: "Ana Kovač", normalizedPhone: "385912345678" },
    { id: "b", name: "Ana Kovac", normalizedPhone: "0912345678" },
  ]);
  assert.equal(groups.length, 1);
});
