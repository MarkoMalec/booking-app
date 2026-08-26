import assert from "node:assert/strict";
import test from "node:test";
import {
  planBulkShiftRuleRemoval,
  resolveBulkDeleteRange,
  ruleOccursInBulkDeleteRange,
} from "../../src/lib/scheduling/bulkShiftDelete.js";

void test("bulk cleanup resolves calendar day, week, month and year ranges", () => {
  assert.deepEqual(resolveBulkDeleteRange("DAY", "2026-08-26"), {
    from: "2026-08-26",
    to: "2026-08-26",
  });
  assert.deepEqual(resolveBulkDeleteRange("WEEK", "2026-08-26"), {
    from: "2026-08-24",
    to: "2026-08-30",
  });
  assert.deepEqual(resolveBulkDeleteRange("MONTH", "2028-02-12"), {
    from: "2028-02-01",
    to: "2028-02-29",
  });
  assert.deepEqual(resolveBulkDeleteRange("YEAR", "2026-08-26"), {
    from: "2026-01-01",
    to: "2026-12-31",
  });
});

void test("bulk cleanup supports future-only and complete reset ranges", () => {
  assert.deepEqual(resolveBulkDeleteRange("FUTURE", "2026-08-26"), {
    from: "2026-08-26",
    to: null,
  });
  assert.deepEqual(resolveBulkDeleteRange("ALL", "2026-08-26"), {
    from: null,
    to: null,
  });
});

void test("bulk cleanup only matches rules with an occurrence inside the range", () => {
  const alternatingMonday = {
    dayOfWeek: 1,
    recurrenceKind: "WEEKLY" as const,
    recurrenceInterval: 2,
    recurrenceAnchor: "2026-08-24",
    effectiveFrom: "2026-08-24",
    effectiveTo: null,
  };

  assert.equal(
    ruleOccursInBulkDeleteRange(alternatingMonday, {
      from: "2026-08-31",
      to: "2026-09-06",
    }),
    false,
  );
  assert.equal(
    ruleOccursInBulkDeleteRange(alternatingMonday, {
      from: "2026-09-07",
      to: "2026-09-13",
    }),
    true,
  );
});

void test("future cleanup finds sparse recurring rules but ignores ended rules", () => {
  assert.equal(
    ruleOccursInBulkDeleteRange(
      {
        dayOfWeek: 1,
        recurrenceKind: "WEEKLY",
        recurrenceInterval: 52,
        recurrenceAnchor: "2026-01-05",
        effectiveFrom: "2026-01-05",
        effectiveTo: null,
      },
      { from: "2026-01-06", to: null },
    ),
    true,
  );
  assert.equal(
    ruleOccursInBulkDeleteRange(
      {
        dayOfWeek: 1,
        recurrenceKind: "WEEKLY",
        recurrenceInterval: 1,
        effectiveFrom: "2025-01-01",
        effectiveTo: "2025-12-31",
      },
      { from: "2026-01-01", to: null },
    ),
    false,
  );
});

void test("bounded cleanup splits, shortens or removes recurrence without touching outside dates", () => {
  const range = { from: "2026-08-24", to: "2026-08-30" };

  assert.deepEqual(
    planBulkShiftRuleRemoval({ effectiveFrom: null, effectiveTo: null }, range),
    {
      kind: "SPLIT",
      beforeTo: "2026-08-23",
      afterFrom: "2026-08-31",
    },
  );
  assert.deepEqual(
    planBulkShiftRuleRemoval(
      { effectiveFrom: "2026-08-26", effectiveTo: null },
      range,
    ),
    { kind: "UPDATE_START", effectiveFrom: "2026-08-31" },
  );
  assert.deepEqual(
    planBulkShiftRuleRemoval(
      { effectiveFrom: null, effectiveTo: "2026-08-26" },
      range,
    ),
    { kind: "UPDATE_END", effectiveTo: "2026-08-23" },
  );
  assert.deepEqual(
    planBulkShiftRuleRemoval(
      { effectiveFrom: "2026-08-24", effectiveTo: "2026-08-30" },
      range,
    ),
    { kind: "DELETE" },
  );
});

void test("future cleanup truncates an existing rule or removes a future-only rule", () => {
  const range = { from: "2026-09-01", to: null };

  assert.deepEqual(
    planBulkShiftRuleRemoval(
      { effectiveFrom: "2026-01-01", effectiveTo: null },
      range,
    ),
    { kind: "UPDATE_END", effectiveTo: "2026-08-31" },
  );
  assert.deepEqual(
    planBulkShiftRuleRemoval(
      { effectiveFrom: "2026-09-01", effectiveTo: null },
      range,
    ),
    { kind: "DELETE" },
  );
});
