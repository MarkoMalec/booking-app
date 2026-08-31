import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";
import {
  applySetupWizardAction,
  setupWizardActionSchema,
  setupWizardStateFrom,
} from "~/lib/setup-wizard/state";

/**
 * The guide's own bookkeeping: skipped steps, where the owner left off, and
 * whether it still belongs in the sidebar.
 *
 * Nothing a step actually configures passes through here — every step writes
 * through the same endpoint the matching settings page uses, so a value set in
 * the guide and the same value set in Postavke are indistinguishable
 * afterwards.
 */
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

  const parsed = setupWizardActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Nepoznata radnja vodiča." },
      { status: 400 },
    );
  }

  const businessId = access.context.business.id;
  const saved = await prisma.$transaction(async (transaction) => {
    // Read and write in one transaction: two tabs skipping different steps at
    // the same time would otherwise each overwrite the other's array.
    const current = await transaction.businessSettings.findUnique({
      where: { businessId },
      select: { setupWizard: true },
    });
    const next = applySetupWizardAction(
      setupWizardStateFrom(current?.setupWizard),
      parsed.data,
    );
    await transaction.businessSettings.update({
      where: { businessId },
      data: { setupWizard: next },
    });
    return next;
  });

  return NextResponse.json(saved);
}
