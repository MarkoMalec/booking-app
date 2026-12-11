import { notFound } from "next/navigation";
import { CancellationForm } from "~/components/admin/location-settings/CancellationForm";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function CancellationSettingsPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) notFound();

  const settings = await prisma.locationSettings.findUniqueOrThrow({
    where: { locationId: location.id },
    select: {
      clientCancellationEnabled: true,
      clientCancellationCutoffMinutes: true,
    },
  });

  return <CancellationForm initial={settings} />;
}

export const dynamic = "force-dynamic";
