import { WidgetInstallationBuilder } from "~/components/admin/WidgetInstallationBuilder";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function WidgetSettingsPage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          Instalaciju widgeta uređuje vlasnik
        </h1>
        <p className="mt-2 text-muted-foreground">
          Widget predstavlja cijelo poslovanje i njegove javne lokacije.
        </p>
      </div>
    );
  }

  const locations = await prisma.location.findMany({
    where: {
      businessId: context.business.id,
      status: "ACTIVE",
      publicBookingEnabled: true,
    },
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, slug: true },
  });

  return (
    <WidgetInstallationBuilder
      businessName={context.business.name}
      businessSlug={context.business.slug}
      locations={locations}
    />
  );
}

export const dynamic = "force-dynamic";
