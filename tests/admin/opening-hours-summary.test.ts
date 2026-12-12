import assert from "node:assert/strict";
import test from "node:test";
import { openingHoursSummary } from "../../src/lib/admin/opening-hours-summary.ts";

const day = (
  dayOfWeek: number,
  opensAt: string,
  closesAt: string,
  isClosed = false,
) => ({
  dayOfWeek,
  opensAt,
  closesAt,
  isClosed,
});

void test("merges consecutive days with the same hours", () => {
  const week = [1, 2, 3, 4, 5].map((d) => day(d, "08:00", "20:00"));
  assert.equal(
    openingHoursSummary([
      ...week,
      day(6, "09:00", "14:30"),
      day(0, "09:00", "14:00", true),
    ]),
    "Pon–Pet 8–20 · Sub 9–14:30",
  );
});

void test("does not merge across a closed day", () => {
  assert.equal(
    openingHoursSummary([
      day(1, "08:00", "16:00"),
      day(2, "08:00", "16:00", true),
      day(3, "08:00", "16:00"),
    ]),
    "Pon 8–16 · Sri 8–16",
  );
  assert.equal(openingHoursSummary([]), "Zatvoreno cijeli tjedan");
});
