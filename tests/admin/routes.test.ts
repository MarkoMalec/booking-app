import assert from "node:assert/strict";
import test from "node:test";
import {
  adminPath,
  isLegacyAdminPathname,
  parseAdminPathname,
  resolveActiveNavUrl,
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

void test("the most specific sidebar entry wins, not every ancestor", () => {
  const base = "/admin/emm/main";
  const urls = [
    base,
    `${base}/termini/kalendar`,
    `${base}/klijenti`,
    `${base}/djelatnici`,
    `${base}/postavke`,
    `${base}/postavke/poslovanje`,
    `${base}/postavke/poslovanje/usluge`,
    `${base}/postavke/poslovanje/raspored`,
    `${base}/postavke/poslovanje/identitet`,
  ];

  // The reported bug: opening "Usluge i kategorije" also lit up its ancestors.
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/poslovanje/usluge`, "", urls),
    `${base}/postavke/poslovanje/usluge`,
  );
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/poslovanje/raspored`, "", urls),
    `${base}/postavke/poslovanje/raspored`,
  );
  // The ancestors themselves still resolve to themselves.
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/poslovanje`, "", urls),
    `${base}/postavke/poslovanje`,
  );
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke`, "", urls),
    `${base}/postavke`,
  );
});

void test("a deep page with no entry of its own highlights its nearest ancestor", () => {
  const base = "/admin/emm/main";
  const urls = [base, `${base}/djelatnici`, `${base}/postavke`];

  assert.equal(
    resolveActiveNavUrl(`${base}/djelatnici/42/raspored`, "", urls),
    `${base}/djelatnici`,
  );
  // The dashboard root must not swallow every page beneath it.
  assert.equal(resolveActiveNavUrl(base, "", urls), base);
});

void test("a filtered view outranks the entry it filters, but only when it matches", () => {
  const base = "/admin/emm/main";
  const urls = [
    base,
    `${base}/odsutnosti`,
    `${base}/odsutnosti?type=VACATION`,
    `${base}/odsutnosti?type=SICKNESS`,
  ];

  assert.equal(
    resolveActiveNavUrl(`${base}/odsutnosti`, "type=VACATION", urls),
    `${base}/odsutnosti?type=VACATION`,
  );
  assert.equal(
    resolveActiveNavUrl(`${base}/odsutnosti`, "", urls),
    `${base}/odsutnosti`,
  );
  assert.equal(
    resolveActiveNavUrl(`${base}/odsutnosti`, "type=OTHER", urls),
    `${base}/odsutnosti`,
  );
});

void test("a path outside the sidebar matches nothing", () => {
  const base = "/admin/emm/main";
  assert.equal(
    resolveActiveNavUrl("/prijava", "", [base, `${base}/klijenti`]),
    null,
  );
  // A sibling that merely shares a name prefix is not a match.
  assert.equal(
    resolveActiveNavUrl(`${base}/postavkexyz`, "", [`${base}/postavke`]),
    null,
  );
});
