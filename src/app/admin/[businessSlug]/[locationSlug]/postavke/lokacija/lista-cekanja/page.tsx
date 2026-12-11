import { notFound } from "next/navigation";
import { WaitlistForm } from "~/components/admin/location-settings/WaitlistForm";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { prisma } from "~/lib/prisma";
import {
  waitlistSettingsFrom,
  WAITLIST_SETTINGS_SELECT,
} from "~/lib/waitlist/settings";

export default async function WaitlistSettingsPage({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) notFound();

  const settings = await prisma.locationSettings.findUniqueOrThrow({
    where: { locationId: location.id },
    select: WAITLIST_SETTINGS_SELECT,
  });

  return (
    <WaitlistForm
      initial={waitlistSettingsFrom(settings)}
      entitled={context.entitlements.features.waitlist}
      automationHref={adminPath(
        businessSlug,
        locationSlug,
        "postavke/poslovanje/poruke/automatizacija",
      )}
    />
  );
}

export const dynamic = "force-dynamic";
