import assert from "node:assert/strict";
import test from "node:test";
import { widgetSiteOrigin } from "../../src/lib/public-booking/widgetSite.ts";

void test("a load from the reported customer site counts", () => {
  assert.equal(
    widgetSiteOrigin(
      "https://salonlana.hr",
      "https://salonlana.hr/rezervacije",
      "sloth.hr",
    ),
    "https://salonlana.hr",
  );
});

void test("missing, mismatched or own-app loads do not count", () => {
  assert.equal(widgetSiteOrigin(undefined, "https://a.hr/", "sloth.hr"), null);
  assert.equal(
    widgetSiteOrigin("https://a.hr", "https://b.hr/", "sloth.hr"),
    null,
  );
  assert.equal(
    widgetSiteOrigin("https://sloth.hr", "https://sloth.hr/admin", "sloth.hr"),
    null,
  );
});
