import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import {
  bookingAppearanceFromSettings,
  bookingAppearanceSchema,
} from "~/lib/public-booking/appearance";
import { prisma } from "~/lib/prisma";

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
  const parsed = bookingAppearanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Postavke izgleda nisu ispravne.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const value = parsed.data;
  const saved = await prisma.businessSettings.update({
    where: { businessId: access.context.business.id },
    data: {
      bookingPrimaryColor: value.primaryColor.toUpperCase(),
      bookingBackgroundColor: value.backgroundColor.toUpperCase(),
      bookingSurfaceColor: value.surfaceColor.toUpperCase(),
      bookingBorderColor: value.borderColor.toUpperCase(),
      bookingSummaryColor: value.summaryColor.toUpperCase(),
      bookingTextColor: value.textColor.toUpperCase(),
      bookingCornerRadius: value.cornerRadius,
      bookingFontFamily: value.fontFamily,
      bookingDensity: value.density,
      bookingShowLocationContact: value.showLocationContact,
      bookingShowWorkerImages: value.showWorkerImages,
      bookingCardShadow: value.cardShadow,
    },
  });

  return NextResponse.json(bookingAppearanceFromSettings(saved));
}
