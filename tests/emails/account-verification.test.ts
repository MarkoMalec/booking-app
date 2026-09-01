import assert from "node:assert/strict";
import test from "node:test";
import { renderEmailVerification } from "../../src/emails/account-verification.tsx";

void test("account verification renders the Sloth palette, mascot and fallback link", () => {
  const email = renderEmailVerification({
    name: "Ana Kovač",
    url: "https://app.sloth.hr/potvrda-racuna?token=test-token",
    imageUrl: "https://app.sloth.hr/assets/sloth-poses/sloth-waving.png",
  });

  assert.equal(email.subject, "Potvrdite svoju email adresu");
  assert.ok(email.html.startsWith("<!DOCTYPE html><html"));
  assert.ok(email.html.includes("Bok Ana,"));
  assert.ok(email.html.includes("#183126"));
  assert.ok(email.html.includes("#D86F3D"));
  assert.ok(email.html.includes("#F3ECDD"));
  assert.ok(email.html.includes("sloth-waving.png"));
  assert.ok(email.html.includes("sl-account-hero"));
  // The mascot sits in its own bottom-aligned column: Gmail strips
  // `position`, so absolute placement would hide it entirely.
  assert.ok(email.html.includes("sl-account-mascot"));
  assert.ok(!email.html.includes("position:absolute"));
  assert.ok(email.html.includes("vertical-align:bottom"));
  assert.ok(email.html.includes("Potvrdi email adresu"));
  assert.ok(email.html.includes("token=test-token"));
  assert.ok(email.text.includes("Poveznica vrijedi 24 sata."));
});

void test("account verification safely escapes user-controlled values", () => {
  const email = renderEmailVerification({
    name: "<script>alert(1)</script>",
    url: "https://app.sloth.hr/potvrda-racuna?token=a&next=b",
  });

  assert.ok(!email.html.includes("<script>alert(1)</script>"));
  assert.ok(email.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(email.html.includes("token=a&amp;next=b"));
});
