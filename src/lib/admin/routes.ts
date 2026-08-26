export const ADMIN_ROUTE_BUSINESS_HEADER = "x-booking-admin-business-slug";
export const ADMIN_ROUTE_LOCATION_HEADER = "x-booking-admin-location-slug";
export const ACTIVE_LOCATION_COOKIE = "booking-active-location";

const LEGACY_ADMIN_ROOTS = new Set([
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
