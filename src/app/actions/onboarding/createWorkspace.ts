"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";
import { adminPath } from "~/lib/admin/routes";
import { uniqueSlug } from "~/lib/organization/slug";
import {
  onboardingSchema,
  type OnboardingValues,
} from "~/lib/onboarding/contracts";
import { getOnboardingState } from "~/lib/onboarding/status";

export type CreateWorkspaceResult =
  | { success: true; redirectTo: string }
  | { error: string; fieldErrors?: Record<string, string[] | undefined> };

/** Mon–Sat 09:00–17:00, closed Sunday. Editable right after onboarding. */
function defaultOpeningHours() {
  return Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    opensAt: "09:00",
    closesAt: "17:00",
    isClosed: dayOfWeek === 0,
  }));
}

/**
 * Creates the tenant a new owner needs, in one transaction:
 * Business + BusinessSettings + Subscription + owner BusinessMembership +
 * first Location + its settings and opening hours.
 *
 * All-or-nothing on purpose. A partially created tenant (a business with no
 * owner, or an owner with no location) is a state every downstream guard would
 * have to defend against, so it is never allowed to exist.
 */
export async function createWorkspace(
  values: OnboardingValues,
): Promise<CreateWorkspaceResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { error: "Sesija je istekla. Prijavite se ponovno." };
  }

  const parsed = onboardingSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Provjerite unesene podatke.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const data = parsed.data;

  // Guards against a double submit and against an owner who already finished.
  const state = await getOnboardingState();
  if (state.status === "READY") {
    return { error: "Poslovanje je već postavljeno." };
  }
  if (state.status === "NEEDS_LOCATION") {
    return {
      error:
        "Poslovanje već postoji, ali nema aktivnu lokaciju. Dodajte lokaciju u postavkama.",
    };
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: "ADMIN" },
    select: { id: true },
  });
  if (!adminRole) {
    console.error('Onboarding blocked: the "ADMIN" role row is missing.');
    return { error: "Postavljanje trenutno nije moguće. Pokušajte kasnije." };
  }

  const existingSlugs = await prisma.business.findMany({
    select: { slug: true },
  });
  const businessSlug = uniqueSlug(
    data.businessName,
    existingSlugs.map((entry) => entry.slug),
  );
  const locationSlug = uniqueSlug(data.locationName, [], "lokacija");

  const contactEmail = session.user.email?.trim() ?? "";
  const address =
    [data.addressLine1, [data.postalCode, data.city].filter(Boolean).join(" ")]
      .filter((part) => part.trim().length)
      .join(", ") || null;

  try {
    const business = await prisma.$transaction(async (transaction) => {
      const created = await transaction.business.create({
        data: {
          slug: businessSlug,
          settings: {
            create: {
              businessName: data.businessName,
              businessType: data.businessType,
              currency: data.currency,
              timezone: data.timezone,
              contactEmail: contactEmail.length ? contactEmail : null,
              contactPhone: data.contactPhone.length ? data.contactPhone : null,
              address,
              openingHours: { create: defaultOpeningHours() },
            },
          },
          // Every new workspace starts as a free demo: the full dashboard is
          // available, but public booking, e-mail and volume stay capped until
          // the subscription is activated.
          subscription: {
            create: {
              planKey: "demo",
              status: "DEMO",
              note: "Otvoreno samoposlužnom registracijom.",
            },
          },
          memberships: {
            create: {
              userId,
              roleId: adminRole.id,
              businessRole: "OWNER",
              status: "ACTIVE",
              joinedAt: new Date(),
            },
          },
        },
        select: { id: true, slug: true },
      });

      const location = await transaction.location.create({
        data: {
          businessId: created.id,
          slug: locationSlug,
          name: data.locationName,
          addressLine1: data.addressLine1.length ? data.addressLine1 : null,
          postalCode: data.postalCode.length ? data.postalCode : null,
          city: data.city.length ? data.city : null,
          countryCode: data.countryCode,
          contactEmail: contactEmail.length ? contactEmail : null,
          contactPhone: data.locationPhone.length
            ? data.locationPhone
            : data.contactPhone.length
              ? data.contactPhone
              : null,
          timezone: data.timezone,
          status: "ACTIVE",
          publicBookingEnabled: true,
          openingHours: { create: defaultOpeningHours() },
        },
        select: { id: true, slug: true },
      });

      await transaction.locationSettings.create({
        data: { businessId: created.id, locationId: location.id },
      });

      return { ...created, locationSlug: location.slug };
    });

    revalidatePath("/admin");
    return {
      success: true,
      redirectTo: adminPath(business.slug, business.locationSlug),
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error:
          "Naziv je zauzet u istom trenutku. Pokušajte ponovno ili odaberite drugi naziv.",
      };
    }
    console.error("Workspace creation failed:", error);
    return { error: "Postavljanje nije uspjelo. Pokušajte ponovno." };
  }
}
