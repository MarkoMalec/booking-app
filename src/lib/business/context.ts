import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";

const configuredDefaultSlug = process.env.DEFAULT_BUSINESS_SLUG?.trim();
export const DEFAULT_BUSINESS_SLUG = configuredDefaultSlug?.length
  ? configuredDefaultSlug
  : "default";

export async function resolvePublicBusiness(slug?: string) {
  const requestedSlug = slug?.trim();
  return prisma.business.findUnique({
    where: {
      slug: requestedSlug?.length ? requestedSlug : DEFAULT_BUSINESS_SLUG,
    },
    select: {
      id: true,
      slug: true,
      settings: true,
    },
  });
}

async function findBusinessContext(roles: string[]) {
  const session = await auth();
  if (!session?.user) return { session: null, membership: null };

  const membership = await prisma.businessMembership.findFirst({
    where: {
      userId: session.user.id,
      role: { name: { in: roles } },
      ...(session.user.businessId
        ? { businessId: session.user.businessId }
        : {}),
    },
    orderBy: { createdAt: "asc" },
    select: {
      businessId: true,
      role: { select: { name: true } },
      business: {
        select: {
          id: true,
          slug: true,
          settings: true,
        },
      },
    },
  });

  return { session, membership };
}

export function findAdminBusinessContext() {
  return findBusinessContext(["ADMIN"]);
}

export function findStaffBusinessContext() {
  return findBusinessContext(["ADMIN", "WORKER"]);
}

export const getAdminPageContext = cache(async () => {
  const context = await findAdminBusinessContext();
  if (!context.session?.user) redirect("/prijava");
  if (!context.membership) redirect("/prijava?reason=admin-required");
  return {
    session: context.session,
    businessId: context.membership.businessId,
    business: context.membership.business,
  };
});

export const getStaffPageContext = cache(async () => {
  const context = await findStaffBusinessContext();
  if (!context.session?.user) redirect("/prijava");
  if (!context.membership) redirect("/prijava?reason=staff-required");
  return {
    session: context.session,
    businessId: context.membership.businessId,
    business: context.membership.business,
    role: context.membership.role.name,
  };
});
