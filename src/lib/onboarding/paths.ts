/**
 * Route constant kept apart from `./status` so the edge middleware can import
 * it without pulling in Prisma and the auth session.
 */
export const ONBOARDING_PATH = "/pokretanje";
