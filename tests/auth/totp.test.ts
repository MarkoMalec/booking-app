import assert from "node:assert/strict";
import test from "node:test";
import * as OTPAuth from "otpauth";

process.env.AUTH_SECRET ??= "test-secret-for-totp-only";

const { decryptSecret, encryptSecret, totpStep } = await import(
  "../../src/lib/auth/totp.ts"
);

const secret = new OTPAuth.Secret({ size: 20 }).base32;
const codeAt = (offsetSteps: number) =>
  new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) }).generate({
    timestamp: Date.now() + offsetSteps * 30_000,
  });

test("stored keys round-trip and refuse tampering", () => {
  const sealed = encryptSecret(secret);
  assert.notEqual(sealed, secret);
  assert.equal(decryptSecret(sealed), secret);
  const [iv, tag, data] = sealed.split(".");
  const flipped = `${iv}.${tag}.${data!.slice(0, -2)}AA`;
  assert.equal(decryptSecret(flipped), null);
  assert.equal(decryptSecret("garbage"), null);
});

test("accepts the current code and one step of drift", () => {
  assert.notEqual(totpStep(secret, codeAt(0), null), null);
  assert.notEqual(totpStep(secret, codeAt(-1), null), null);
  assert.equal(totpStep(secret, codeAt(-3), null), null);
});

test("never accepts a step twice (replay)", () => {
  const step = totpStep(secret, codeAt(0), null);
  assert.ok(step !== null);
  assert.equal(totpStep(secret, codeAt(0), step), null);
  assert.equal(totpStep(secret, codeAt(-1), step), null);
});

test("rejects anything that is not six digits", () => {
  assert.equal(totpStep(secret, "12345", null), null);
  assert.equal(totpStep(secret, "abcdef", null), null);
  assert.equal(totpStep(secret, ` ${codeAt(0)}`, null), null);
});
