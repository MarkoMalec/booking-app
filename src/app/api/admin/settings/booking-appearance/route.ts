import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import {
  bookingAppearanceFromBrandIdentity,
  bookingAppearanceFromSettings,
  bookingAppearanceOverrideSchema,
  bookingAppearanceSchema,
  bookingColorOverridesFromSettings,
  resolveBookingAppearance,
} from "~/lib/public-booking/appearance";
import { prisma } from "~/lib/prisma";

const IDENTITY_SELECT = {
  brandColors: true,
  brandFontFamily: true,
  brandLogoUrl: true,
} as const;

const APPEARANCE_SELECT = {
  ...IDENTITY_SELECT,
  bookingPrimaryColor: true,
  bookingBackgroundColor: true,
  bookingSurfaceColor: true,
  bookingBorderColor: true,
  bookingSummaryColor: true,
  bookingTextColor: true,
  bookingCornerRadius: true,
  bookingFontFamily: true,
  bookingDensity: true,
  bookingShowLocationContact: true,
  bookingShowWorkerImages: true,
  bookingCardShadow: true,
} as const;

/** `null` keeps inheriting from Identitet; a value is a deliberate override. */
const storedColor = (value: string | null) => value?.toUpperCase() ?? null;

export async function PUT(request: NextRequest) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = bookingAppearanceOverrideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Postavke izgleda nisu ispravne.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const current = await prisma.businessSettings.findUniqueOrThrow({
    where: { businessId: access.context.business.id },
    select: IDENTITY_SELECT,
  });
  const value = parsed.data;
  const {
    primaryColor,
    backgroundColor,
    surfaceColor,
    borderColor,
    summaryColor,
    textColor,
    ...rest
  } = value;

  // Contrast is a property of what visitors actually see, so it is checked on
  // the resolved palette — inherited colours included — not on the overrides.
  const resolved = resolveBookingAppearance(
    bookingAppearanceFromBrandIdentity(brandIdentityFromSettings(current)),
    {
      primaryColor,
      backgroundColor,
      surfaceColor,
      borderColor,
      summaryColor,
      textColor,
    },
    rest,
  );
  const validated = bookingAppearanceSchema.safeParse(resolved);
  if (!validated.success) {
    return NextResponse.json(
      {
        error: "Postavke izgleda nisu ispravne.",
        issues: validated.error.flatten(),
      },
      { status: 400 },
    );
  }

  const saved = await prisma.businessSettings.update({
    where: { businessId: access.context.business.id },
    data: {
      bookingPrimaryColor: storedColor(primaryColor),
      bookingBackgroundColor: storedColor(backgroundColor),
      bookingSurfaceColor: storedColor(surfaceColor),
      bookingBorderColor: storedColor(borderColor),
      bookingSummaryColor: storedColor(summaryColor),
      bookingTextColor: storedColor(textColor),
      bookingCornerRadius: value.cornerRadius,
      bookingFontFamily: value.fontFamily,
      bookingDensity: value.density,
      bookingShowLocationContact: value.showLocationContact,
      bookingShowWorkerImages: value.showWorkerImages,
      bookingCardShadow: value.cardShadow,
    },
    select: APPEARANCE_SELECT,
  });

  return NextResponse.json({
    appearance: bookingAppearanceFromSettings(saved),
    overrides: bookingColorOverridesFromSettings(saved),
  });
}
