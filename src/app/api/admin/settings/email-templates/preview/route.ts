import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { renderBookingEmail } from "~/emails";
import { bookingEmailPreviewData } from "~/emails/preview-data.ts";
import {
  EMAIL_TEMPLATE_TYPES,
  emailTemplateSettingsSchema,
} from "~/lib/email/design";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";

const previewRequestSchema = z
  .object({
    type: z.enum(EMAIL_TEMPLATE_TYPES),
    settings: emailTemplateSettingsSchema,
  })
  .strict();

/** Renders the real template with unsaved draft settings for the live preview. */
export async function POST(request: NextRequest) {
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

  const parsed = previewRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Pregled nije moguć s ovim postavkama." },
      { status: 400 },
    );
  }

  const settings = await prisma.businessSettings.findUnique({
    where: { businessId: access.context.business.id },
    select: {
      businessName: true,
      currency: true,
      timezone: true,
      contactPhone: true,
      contactEmail: true,
      address: true,
    },
  });
  const location = access.context.activeLocation ?? access.context.locations[0];

  const data = bookingEmailPreviewData({
    business: {
      name: settings?.businessName ?? access.context.business.slug,
      timezone: settings?.timezone ?? "Europe/Zagreb",
      currency: settings?.currency ?? "EUR",
      contactPhone: settings?.contactPhone ?? null,
      contactEmail: settings?.contactEmail ?? null,
      websiteUrl: null,
    },
    location: {
      name: location?.name ?? "Glavna lokacija",
      address: settings?.address ?? null,
      contactPhone: settings?.contactPhone ?? null,
    },
  });

  const { subject, html } = renderBookingEmail(
    parsed.data.type,
    data,
    parsed.data.settings,
  );
  return NextResponse.json({ subject, html });
}
