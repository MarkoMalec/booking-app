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

/**
 * The colours a service can be painted on the calendar.
 *
 * A fixed palette rather than a free-for-all: these are the hues that stay
 * legible behind white event text in both themes, and keeping the set small is
 * what makes a board of forty services readable at a glance. A custom colour is
 * still allowed -- the palette is the shortcut, not the boundary.
 */
export const SERVICE_COLOR_PALETTE = [
  { value: "#2563EB", label: "Plava" },
  { value: "#0891B2", label: "Tirkizna" },
  { value: "#0F766E", label: "Zelenoplava" },
  { value: "#15803D", label: "Zelena" },
  { value: "#4D7C0F", label: "Maslinasta" },
  { value: "#B45309", label: "Jantarna" },
  { value: "#EA580C", label: "Narančasta" },
  { value: "#BE123C", label: "Crvena" },
  { value: "#C026D3", label: "Ružičasta" },
  { value: "#7C3AED", label: "Ljubičasta" },
  { value: "#4F46E5", label: "Indigo" },
  { value: "#475569", label: "Siva" },
] as const;

/** Falls to the first swatch, which is also the column default in Postgres. */
export const DEFAULT_SERVICE_COLOR = SERVICE_COLOR_PALETTE[0].value;

/**
 * The colour a newly created service should take.
 *
 * Least-used first, so a fresh catalog walks the palette in order and a mature
 * one keeps spreading rather than piling every new service onto one hue. Ties
 * break on palette order, which makes the choice deterministic.
 */
export function pickServiceColor(usedColors: Iterable<string>): string {
  const counts = new Map<string, number>(
    SERVICE_COLOR_PALETTE.map((swatch) => [swatch.value, 0]),
  );
  for (const color of usedColors) {
    const normalized = normalizeHexColor(color, "");
    const current = counts.get(normalized);
    if (current !== undefined) counts.set(normalized, current + 1);
  }
  let best: string = DEFAULT_SERVICE_COLOR;
  let bestCount = Number.POSITIVE_INFINITY;
  for (const swatch of SERVICE_COLOR_PALETTE) {
    const count = counts.get(swatch.value) ?? 0;
    if (count < bestCount) {
      best = swatch.value;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Whether white or near-black text reads better on `color`.
 *
 * The relative-luminance threshold from WCAG, so a swatch that is picked with
 * the custom colour input still gets a legible label rather than one that
 * happens to be legible only for the palette.
 */
export function readableTextColor(color: string): "#FFFFFF" | "#111827" {
  const hex = normalizeHexColor(color, DEFAULT_SERVICE_COLOR).slice(1);
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance =
    0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance > 0.45 ? "#111827" : "#FFFFFF";
}
