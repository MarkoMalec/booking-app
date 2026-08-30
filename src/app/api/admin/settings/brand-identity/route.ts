import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  brandIdentityFromSettings,
  brandIdentitySchema,
} from "~/lib/branding/identity";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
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

  const parsed = brandIdentitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Identitet brenda nije ispravan.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const identity = parsed.data;
  const saved = await prisma.businessSettings.update({
    where: { businessId: access.context.business.id },
    data: {
      brandColors: identity.colors.map((color) => ({
        ...color,
        value: color.value.toUpperCase(),
      })),
      brandFontFamily: identity.fontFamily,
      brandLogoUrl: identity.logoUrl.length ? identity.logoUrl : null,
    },
    select: {
      brandColors: true,
      brandFontFamily: true,
      brandLogoUrl: true,
    },
  });

  return NextResponse.json(brandIdentityFromSettings(saved));
}
