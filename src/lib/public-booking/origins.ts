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

/**
 * The embed and confirmation pages are framable from any website, so the
 * installer's reported parent origin is accepted as-is once it parses as a bare
 * origin. Nothing is leaked by trusting it: postMessage only delivers when the
 * target origin matches the parent frame's real origin, so a forged value stops
 * the handshake instead of redirecting it somewhere else.
 */
export function resolvePublicEmbedParentOrigin(
  requestedOrigin: string | undefined,
): string | undefined {
  if (!requestedOrigin) return undefined;
  return normalizeOrigin(requestedOrigin) ?? undefined;
}
