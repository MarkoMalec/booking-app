import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { CODE_PATTERN } from "../../schema/login.ts";
import { derivedKey } from "./secrets.ts";

/** Authenticator-app keys: stored encrypted, checked as RFC 6238 codes. */

const KEY_PURPOSE = "totp-key";

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derivedKey(KEY_PURPOSE), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data]
    .map((part) => part.toString("base64url"))
    .join(".");
}

export function decryptSecret(stored: string): string | null {
  try {
    const [iv, tag, data] = stored
      .split(".")
      .map((part) => Buffer.from(part, "base64url"));
    if (!iv || !tag || !data) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      derivedKey(KEY_PURPOSE),
      iv,
    );
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString(
      "utf8",
    );
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ TOTP */

function totp(secret: string, label?: string) {
  return new OTPAuth.TOTP({
    issuer: "Sloth",
    label,
    secret: OTPAuth.Secret.fromBase32(secret),
    algorithm: "SHA1",
    digits: 6,
    period: 30,
  });
}

/** A new key, the link apps open, and the same link as a QR code. */
export async function newAuthenticatorKey(account: string) {
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  const uri = totp(secret, account).toString();
  // Fixed black on white: a QR code must stay scannable in dark mode.
  const svg = await QRCode.toString(uri, {
    type: "svg",
    margin: 1,
    color: { dark: "#000000", light: "#ffffff" },
  });
  return {
    secret,
    uri,
    qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
  };
}

/**
 * The 30-second step `code` belongs to, allowing one step of clock drift
 * either way; null when it doesn't match or that step was already used.
 */
export function totpStep(
  secret: string,
  code: string,
  lastStep: number | null,
): number | null {
  if (!CODE_PATTERN.test(code)) return null;
  const now = Date.now();
  const delta = totp(secret).validate({ token: code, timestamp: now, window: 1 });
  if (delta === null) return null;
  const step = OTPAuth.TOTP.counter({ period: 30, timestamp: now }) + delta;
  return lastStep !== null && step <= lastStep ? null : step;
}
