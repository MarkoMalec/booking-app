import assert from "node:assert/strict";
import test from "node:test";
import {
  countChanges,
  unsavedLabel,
} from "../../src/lib/admin/unsaved-changes.ts";

void test("counts changed fields and changed list rows", () => {
  const before = { zone: "Europe/Zagreb", days: [1, 2, 3], note: "a" };
  assert.equal(countChanges(before, before), 0);
  assert.equal(countChanges(before, { ...before, note: "b" }), 1);
  assert.equal(countChanges(before, { ...before, days: [1, 9, 9] }), 2);
  assert.equal(countChanges(before, { ...before, days: [1, 2, 3, 4] }), 1);
});

void test("uses Croatian plural forms", () => {
  assert.equal(unsavedLabel(1), "1 nespremljena promjena");
  assert.equal(unsavedLabel(3), "3 nespremljene promjene");
  assert.equal(unsavedLabel(5), "5 nespremljenih promjena");
  assert.equal(unsavedLabel(11), "11 nespremljenih promjena");
  assert.equal(unsavedLabel(21), "21 nespremljena promjena");
});
