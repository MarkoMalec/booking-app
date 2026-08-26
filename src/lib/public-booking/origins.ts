const DEFAULT_LOCAL_ORIGINS = ["http://localhost:3000"];

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin === value ? value : null;
  } catch {
    return null;
  }
}

export function getPublicBookingAllowedOrigins(): string[] {
  const configured = process.env.PUBLIC_BOOKING_ALLOWED_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origins = configured?.length ? configured : DEFAULT_LOCAL_ORIGINS;
  return origins.flatMap((origin) => {
    const normalized = normalizeOrigin(origin);
    return normalized ? [normalized] : [];
  });
}

export function isPublicBookingOriginAllowed(
  origin: string | null,
  applicationOrigin?: string,
): boolean {
  if (!origin) return true;
  const normalizedOrigin = normalizeOrigin(origin);
  if (!normalizedOrigin) return false;
  const normalizedApplicationOrigin = applicationOrigin
    ? normalizeOrigin(applicationOrigin)
    : null;
  return (
    normalizedOrigin === normalizedApplicationOrigin ||
    getPublicBookingAllowedOrigins().includes(normalizedOrigin)
  );
}

export function resolvePublicEmbedParentOrigin(
  requestedOrigin: string | undefined,
  referrer: string | null,
): string | undefined {
  if (!requestedOrigin) return undefined;
  const normalized = normalizeOrigin(requestedOrigin);
  if (!normalized) return undefined;
  if (getPublicBookingAllowedOrigins().includes(normalized)) return normalized;
  try {
    return referrer && new URL(referrer).origin === normalized
      ? normalized
      : undefined;
  } catch {
    return undefined;
  }
}
