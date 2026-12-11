import { AppearancePanel } from "~/components/admin/email-settings/AppearancePanel";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { prisma } from "~/lib/prisma";

export default async function EmailAppearancePage({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  const context = await getDashboardPageContext();
  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { businessId: context.business.id },
    select: {
      brandColors: true,
      brandFontFamily: true,
      brandLogoUrl: true,
    },
  });

  return (
    <AppearancePanel
      brandIdentity={brandIdentityFromSettings(settings)}
      identityHref={adminPath(
        businessSlug,
        locationSlug,
        "postavke/poslovanje/identitet",
      )}
    />
  );
}

export const dynamic = "force-dynamic";
