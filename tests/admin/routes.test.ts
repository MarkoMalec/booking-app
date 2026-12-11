import assert from "node:assert/strict";
import test from "node:test";
import {
  adminPath,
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

void test("only /admin itself is scope-less", () => {
  assert.equal(parseAdminPathname("/admin"), null);
  assert.equal(parseAdminPathname("/prijava"), null);
  // Every other second segment is a business slug. One that belongs to nobody
  // is not this function's problem: the dashboard context compares it with the
  // signed-in actor's own business and answers 404 when they differ.
  assert.deepEqual(parseAdminPathname("/admin/smjene"), {
    businessSlug: "smjene",
    locationSlug: undefined,
  });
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
    `${base}/postavke/poslovanje/identitet`,
    `${base}/postavke/lokacija`,
    `${base}/postavke/lokacija/radno-vrijeme`,
  ];

  // The reported bug: opening "Usluge i kategorije" also lit up its ancestors.
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/poslovanje/usluge`, "", urls),
    `${base}/postavke/poslovanje/usluge`,
  );
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/lokacija/radno-vrijeme`, "", urls),
    `${base}/postavke/lokacija/radno-vrijeme`,
  );
  // A section index is the entry for any tab under it that has none of its own.
  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/lokacija/otkazivanje`, "", urls),
    `${base}/postavke/lokacija`,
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

void test("a settings tab does not light up the daily-work entry it shares a name with", () => {
  const base = "/admin/emm/main";
  const urls = [
    base,
    `${base}/lista-cekanja`,
    `${base}/postavke/lokacija`,
    `${base}/postavke/lokacija/lista-cekanja`,
  ];

  assert.equal(
    resolveActiveNavUrl(`${base}/postavke/lokacija/lista-cekanja`, "", urls),
    `${base}/postavke/lokacija/lista-cekanja`,
  );
  assert.equal(
    resolveActiveNavUrl(`${base}/lista-cekanja`, "", urls),
    `${base}/lista-cekanja`,
  );
});
