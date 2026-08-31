/**
 * Hex colour normalisation for `<input type="color">`.
 *
 * The control only accepts the full `#rrggbb` form: handing it a shorthand such
 * as `#000` makes the browser log "The specified value does not conform to the
 * required format" on every render, which is how a single stored shorthand ends
 * up as hundreds of console errors. Stored colours are normalised on the way
 * into the input instead of being rewritten in the database, so a value saved
 * before this existed keeps rendering as the colour its owner picked.
 */

const FULL_HEX = /^#[0-9a-fA-F]{6}$/;
const SHORT_HEX = /^#[0-9a-fA-F]{3}$/;

/** `#abc` → `#aabbcc`, `abcdef` → `#abcdef`, anything unusable → `fallback`. */
export function normalizeHexColor(
  value: string | null | undefined,
  fallback = "#000000",
): string {
  const candidate = value?.trim() ?? "";
  const prefixed = candidate.startsWith("#") ? candidate : `#${candidate}`;
  if (FULL_HEX.test(prefixed)) return prefixed.toUpperCase();
  if (SHORT_HEX.test(prefixed)) {
    const [, red, green, blue] = prefixed.split("");
    return `#${red}${red}${green}${green}${blue}${blue}`.toUpperCase();
  }
  return fallback;
}

/** Default calendar colour for a newly created worker. */
export const DEFAULT_WORKER_COLOR = "#6366F1";
