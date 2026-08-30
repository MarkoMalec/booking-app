import { BrandIdentityForm } from "~/components/admin/BrandIdentityForm";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function BrandIdentityPage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Identitet uređuje vlasnik</h1>
        <p className="mt-2 text-muted-foreground">
          Boje i tipografija brenda vrijede za cijelo poslovanje.
        </p>
      </div>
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
