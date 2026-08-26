import assert from "node:assert/strict";
import test from "node:test";
import {
  adminPath,
  isLegacyAdminPathname,
  parseAdminPathname,
} from "../../src/lib/admin/routes.js";

void test("parses canonical business and location admin routes", () => {
  assert.deepEqual(parseAdminPathname("/admin/emm-beauty/zagreb-centar"), {
    businessSlug: "emm-beauty",
    locationSlug: "zagreb-centar",
  });
  assert.deepEqual(
    parseAdminPathname("/admin/emm-beauty/all/termini/kalendar"),
    { businessSlug: "emm-beauty", locationSlug: "all" },
  );
});

void test("does not mistake legacy admin pages for business routes", () => {
  assert.equal(parseAdminPathname("/admin/smjene"), null);
  assert.equal(parseAdminPathname("/admin/djelatnici/user-a"), null);
  assert.equal(isLegacyAdminPathname("/admin/postavke/salon"), true);
  assert.equal(isLegacyAdminPathname("/admin/emm-beauty/centar"), false);
});

void test("builds self-contained scoped admin links", () => {
  assert.equal(
    adminPath("emm-beauty", "zagreb-centar", "/smjene"),
    "/admin/emm-beauty/zagreb-centar/smjene",
  );
  assert.equal(
    adminPath("salon & spa", "centar/istok"),
    "/admin/salon%20%26%20spa/centar%2Fistok",
  );
});
