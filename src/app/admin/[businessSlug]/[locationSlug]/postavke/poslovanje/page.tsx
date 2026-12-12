import { PageHeader } from "~/components/admin/page/PageHeader";
import { BusinessProfileForm } from "~/components/admin/BusinessProfileForm";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function BusinessProfilePage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <PageHeader
        destination="business-profile"
        description="Podatke o poslovanju uređuje vlasnik."
      />
    );
  }
  const businessId = context.business.id;
  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { businessId },
    select: {
      businessName: true,
      businessType: true,
      contactEmail: true,
      contactPhone: true,
      address: true,
      currency: true,
      legalName: true,
      oib: true,
      vatId: true,
      registeredAddress: true,
      billingAddress: true,
    },
  });

  return (
    <>
      <PageHeader
        destination="business-profile"
        description="Naziv, kontakt i pravni podaci koji se prikazuju klijentima i na računima."
      />
      <BusinessProfileForm
        initialValue={{
          businessName: settings.businessName,
          businessType: settings.businessType,
          contactEmail: settings.contactEmail ?? "",
          contactPhone: settings.contactPhone ?? "",
          address: settings.address ?? "",
          currency: settings.currency,
          legalName: settings.legalName ?? "",
          oib: settings.oib ?? "",
          vatId: settings.vatId ?? "",
          registeredAddress: settings.registeredAddress ?? "",
          billingAddress: settings.billingAddress ?? "",
        }}
      />
    </>
  );
}

export const dynamic = "force-dynamic";
