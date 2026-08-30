import { BusinessProfileForm } from "~/components/admin/BusinessProfileForm";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function SalonSettingsPage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          Postavke poslovanja uređuje vlasnik
        </h1>
        <p className="mt-2 text-muted-foreground">
          Kontakt, radno vrijeme i operativne postavke lokacije dostupne su kroz
          Lokacije.
        </p>
      </div>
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
    <div className="mx-auto w-full max-w-5xl space-y-7 pb-12">
      <div>
        <p className="text-sm font-medium text-primary">Postavke poslovanja</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Podaci o poslovanju
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Osnovni identitet i kontaktni podaci poslovanja. Rasporedi djelatnika
          uređuju se na profilu svakog djelatnika.
        </p>
      </div>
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
    </div>
  );
}

export const dynamic = "force-dynamic";
