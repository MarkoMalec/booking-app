import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { widgetConfigSchema } from "~/lib/public-booking/widgetConfig";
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
  const parsed = widgetConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Postavke widgeta nisu ispravne.",
      },
      { status: 400 },
    );
  }
  const config = parsed.data;
  if (config.locationSlug) {
    const location = await prisma.location.findFirst({
      where: {
        businessId: access.context.business.id,
        slug: config.locationSlug,
        status: "ACTIVE",
        publicBookingEnabled: true,
      },
      select: { id: true },
    });
    if (!location) {
      return NextResponse.json(
        { error: "Odabrana lokacija ne prima online rezervacije." },
        { status: 400 },
      );
    }
  }

  await prisma.businessSettings.update({
    where: { businessId: access.context.business.id },
    data: { widgetConfig: config },
  });
  return NextResponse.json({ config });
}
