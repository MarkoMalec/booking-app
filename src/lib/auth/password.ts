import bcrypt from "bcryptjs";

const BCRYPT_COST = 12;

/**
 * Compared against when no user (or no password) matches, so a miss costs the
 * same as a wrong password. Without it, response time reveals which e-mail
 * addresses have accounts.
 */
const TIMING_EQUALIZER_HASH =
  "$2a$12$6zhL.o/koHeJ823SENYLw.hYGAwwvF/AGsNbi299eYOYzmPxDEq1q";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/** Always runs one comparison, even when there is no hash to compare with. */
export async function passwordMatches(
  password: string,
  hash: string | null | undefined,
): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? TIMING_EQUALIZER_HASH);
  return matches && !!hash;
}
