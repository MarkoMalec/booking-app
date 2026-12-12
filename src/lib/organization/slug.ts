/**
 * URL slugs for businesses and locations.
 *
 * Business slugs appear at `/admin/[businessSlug]` and `/book/[businessSlug]`,
 * so they must not collide with the reserved segments those routers already
 * interpret.
 */

/** Segments the admin router treats specially; see `~/lib/admin/routes`. */
const RESERVED_SLUGS = new Set([
  "admin",
  "all",
  "api",
  "book",
  "embed",
  "prijava",
  "registracija",
  "pokretanje",
  "confirmation",
  "potvrda-racuna",
  "datoteke",
  "djelatnici",
  "klijenti",
  "lokacije",
  "odsutnosti",
  "ovlasti",
  "postavke",
  "smjene",
  "termini",
  "transferi",
  "usluge",
]);

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/**
 * Turns `value` into a slug that is not reserved and not in `taken`,
 * appending `-2`, `-3`, … as needed.
 */
export function uniqueSlug(
  value: string,
  taken: Iterable<string>,
  fallback = "salon",
): string {
  const base = slugify(value) || fallback;
  const used = new Set(taken);
  let candidate = RESERVED_SLUGS.has(base) ? `${base}-1` : base;
  let suffix = 2;
  while (used.has(candidate) || RESERVED_SLUGS.has(candidate)) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}
