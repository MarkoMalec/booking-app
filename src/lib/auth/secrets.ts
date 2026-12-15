import { hkdfSync } from "node:crypto";

/**
 * A key per purpose, derived from AUTH_SECRET so there is no second secret to
 * manage. shortcut: rotating AUTH_SECRET voids connected authenticator apps
 * (people fall back to e-mailed codes and reconnect); add a dedicated key if
 * the secret ever has to rotate routinely.
 */
export function derivedKey(purpose: string): Buffer {
  return Buffer.from(
    hkdfSync("sha256", authSecret(), "", `sloth:${purpose}`, 32),
  );
}

/** Never fall back to an empty secret: that would make every seal forgeable. */
export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set.");
  return secret;
}
