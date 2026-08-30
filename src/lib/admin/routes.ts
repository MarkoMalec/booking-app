export const ADMIN_ROUTE_BUSINESS_HEADER = "x-booking-admin-business-slug";
export const ADMIN_ROUTE_LOCATION_HEADER = "x-booking-admin-location-slug";
export const ACTIVE_LOCATION_COOKIE = "booking-active-location";
/**
 * The HTTP method of the incoming request, stamped by the middleware.
 *
 * Route handlers know their own method, but the shared authorization helpers
 * they call do not receive the request. The middleware always overwrites this
 * header, so a client cannot forge it to disguise a write as a read.
 */
export const REQUEST_METHOD_HEADER = "x-booking-request-method";

/** Methods that may modify data and therefore need a writable subscription. */
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isWriteMethod(method: string | null | undefined): boolean {
  return WRITE_METHODS.has((method ?? "").toUpperCase());
}

const LEGACY_ADMIN_ROOTS = new Set([
  "datoteke",
  "djelatnici",
  "klijenti",
  "lista-cekanja",
  "lokacije",
  "odsutnosti",
  "ovlasti",
  "postavke",
  "smjene",
  "termini",
  "transferi",
]);

export type AdminRouteScope = {
  businessSlug: string;
  locationSlug?: string;
};

function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseAdminPathname(pathname: string): AdminRouteScope | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "admin" || !segments[1]) return null;
  if (LEGACY_ADMIN_ROOTS.has(segments[1])) return null;

  return {
    businessSlug: decodeSegment(segments[1]),
    locationSlug: segments[2] ? decodeSegment(segments[2]) : undefined,
  };
}

export function isLegacyAdminPathname(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  return segments[0] === "admin" && LEGACY_ADMIN_ROOTS.has(segments[1] ?? "");
}

export function adminPath(
  businessSlug: string,
  locationSlug: string,
  path = "",
) {
  const suffix = path.replace(/^\/+/, "");
  const base = `/admin/${encodeURIComponent(businessSlug)}/${encodeURIComponent(locationSlug)}`;
  return suffix ? `${base}/${suffix}` : base;
}

/**
 * Which sidebar entry the current page belongs to.
 *
 * Highlighting "any nav item whose URL prefixes the current path" is wrong the
 * moment two entries share a prefix: `/postavke/poslovanje/usluge` would light
 * up "Usluge i kategorije" *and* every ancestor entry above it. The most
 * specific match wins instead, so exactly one entry is ever active and a deep
 * page with no entry of its own still highlights its nearest ancestor.
 *
 * `search` lets query-scoped entries (`/odsutnosti?type=VACATION`) outrank the
 * unfiltered entry they sit under, but only when every one of their parameters
 * is actually present.
 */
export function resolveActiveNavUrl(
  pathname: string,
  search: string,
  urls: readonly string[],
): string | null {
  const current = new URLSearchParams(search);
  let best: string | null = null;
  let bestScore = -1;

  for (const url of urls) {
    const score = navMatchScore(pathname, current, url);
    if (score > bestScore) {
      bestScore = score;
      best = url;
    }
  }
  return best;
}

/** Specificity of one nav URL against the current location, or -1 for no match. */
function navMatchScore(
  pathname: string,
  current: URLSearchParams,
  url: string,
): number {
  const [rawPath = "", rawQuery] = url.split("?");
  if (pathname !== rawPath && !pathname.startsWith(`${rawPath}/`)) return -1;

  if (!rawQuery) return rawPath.length;

  const expected = new URLSearchParams(rawQuery);
  for (const [key, value] of expected) {
    if (current.get(key) !== value) return -1;
  }
  // A matching filter is always more specific than the view it filters.
  return rawPath.length + 1000 + rawQuery.length;
}
