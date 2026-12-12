import { PageHeader } from "~/components/admin/page/PageHeader";
import { BrandIdentityForm } from "~/components/admin/BrandIdentityForm";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function BrandPage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <PageHeader
        destination="brand"
        description="Brend uređuje vlasnik; vrijedi za cijelo poslovanje."
      />
    );
  }

  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { businessId: context.business.id },
    select: {
      businessName: true,
      brandColors: true,
      brandFontFamily: true,
      brandLogoUrl: true,
    },
  });

  return (
    <BrandIdentityForm
      businessName={settings.businessName}
      initialValue={brandIdentityFromSettings(settings)}
    />
  );
}

export const dynamic = "force-dynamic";
