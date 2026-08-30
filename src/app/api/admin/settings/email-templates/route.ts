import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  emailAutomationFromSettings,
  emailAutomationSchema,
} from "~/lib/email/automation";
import {
  emailTemplateSettingsFromSettings,
  emailTemplateSettingsSchema,
} from "~/lib/email/design";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import { EMAIL_SETTINGS_SELECT } from "~/lib/email/send";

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

  const parsed = z
    .object({
      design: emailTemplateSettingsSchema.shape.design,
      templates: emailTemplateSettingsSchema.shape.templates,
      automation: emailAutomationSchema,
    })
    .strict()
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Postavke e-mail predložaka nisu ispravne.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const saved = await prisma.businessSettings.update({
    where: { businessId: access.context.business.id },
    data: {
      emailDesign: parsed.data.design,
      emailTemplates: parsed.data.templates,
      emailAutomation: parsed.data.automation,
    },
    select: EMAIL_SETTINGS_SELECT,
  });

  return NextResponse.json({
    ...emailTemplateSettingsFromSettings(saved),
    automation: emailAutomationFromSettings(saved),
  });
}
