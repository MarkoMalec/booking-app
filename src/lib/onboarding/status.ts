import { cache } from "react";
import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";
import { ONBOARDING_PATH } from "./paths.ts";

/**
 * Where a signed-in user sits relative to having a usable workspace.
 *
 * A brand-new account has no `BusinessMembership` at all. Without an explicit
 * state for that, such a user authenticates successfully and is then bounced
 * straight back to the sign-in page by every admin guard -- an infinite loop.
 * The onboarding gate exists to catch exactly that state.
 */
export type OnboardingState =
  | { status: "ANONYMOUS" }
  /** Signed in, but owns no business yet: must complete the wizard. */
  | { status: "NEEDS_WORKSPACE"; userId: string }
  /** Owns a business but it has no active location: must finish setup. */
  | { status: "NEEDS_LOCATION"; userId: string; businessId: string }
  | { status: "READY"; userId: string; businessId: string; businessSlug: string };

export const getOnboardingState = cache(async (): Promise<OnboardingState> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { status: "ANONYMOUS" };

  const membership = await prisma.businessMembership.findFirst({
    where: { userId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: {
      businessId: true,
      business: {
        select: {
          slug: true,
          locations: {
            where: { status: "ACTIVE" },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  });

  if (!membership) return { status: "NEEDS_WORKSPACE", userId };
  if (!membership.business.locations.length) {
    return {
      status: "NEEDS_LOCATION",
      userId,
      businessId: membership.businessId,
    };
  }

  return {
    status: "READY",
    userId,
    businessId: membership.businessId,
    businessSlug: membership.business.slug,
  };
});

export { ONBOARDING_PATH };

export function needsOnboarding(state: OnboardingState): boolean {
  return state.status === "NEEDS_WORKSPACE" || state.status === "NEEDS_LOCATION";
}
