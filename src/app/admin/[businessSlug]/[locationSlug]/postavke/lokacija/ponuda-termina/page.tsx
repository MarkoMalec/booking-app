import { notFound } from "next/navigation";
import { SlotOfferForm } from "~/components/admin/location-settings/SlotOfferForm";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function SlotOfferSettingsPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) notFound();

  const settings = await prisma.locationSettings.findUniqueOrThrow({
    where: { locationId: location.id },
    select: { onlineBookingSlotMode: true },
  });

  return (
    <SlotOfferForm
      initial={{ onlineBookingSlotMode: settings.onlineBookingSlotMode }}
    />
  );
}

export const dynamic = "force-dynamic";
