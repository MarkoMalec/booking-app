import { BookingWidgetSettings } from "~/components/admin/widget/BookingWidgetSettings";
import { adminPath } from "~/lib/admin/routes";
import { appUrl } from "~/lib/auth/verification";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import { getDashboardPageContext } from "~/lib/location/context";
import {
  bookingAppearanceFromBrandIdentity,
  bookingAppearanceFromSettings,
  bookingAppearanceSelect,
  bookingColorOverridesFromSettings,
} from "~/lib/public-booking/appearance";
import {
  WIDGET_TABS,
  widgetConfigFromSettings,
} from "~/lib/public-booking/widgetConfig";
import { prisma } from "~/lib/prisma";

export default async function WidgetSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Widget uređuje vlasnik</h1>
        <p className="mt-2 text-muted-foreground">
          Widget predstavlja cijelo poslovanje i njegove javne lokacije.
        </p>
      </div>
    );
  }

  const [{ tab }, settings, locations] = await Promise.all([
    searchParams,
    prisma.businessSettings.findUniqueOrThrow({
      where: { businessId: context.business.id },
      select: {
        ...bookingAppearanceSelect,
        widgetConfig: true,
        widgetSeenAt: true,
        widgetSeenOrigin: true,
      },
    }),
    prisma.location.findMany({
      where: {
        businessId: context.business.id,
        status: "ACTIVE",
        publicBookingEnabled: true,
      },
      orderBy: [{ name: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
  ]);

  const locationSlug =
    context.activeLocation?.slug ?? context.locations[0]?.slug ?? "";

  return (
    <BookingWidgetSettings
      initialTab={WIDGET_TABS.find((key) => key === tab) ?? "prikaz"}
      businessName={context.business.name}
      businessSlug={context.business.slug}
      appOrigin={appUrl()}
      locations={locations}
      appearance={{
        value: bookingAppearanceFromSettings(settings),
        overrides: bookingColorOverridesFromSettings(settings),
      }}
      identityDefaults={bookingAppearanceFromBrandIdentity(
        brandIdentityFromSettings(settings),
      )}
      identityPath={adminPath(
        context.business.slug,
        locationSlug,
        "postavke/poslovanje/brend",
      )}
      config={widgetConfigFromSettings(settings.widgetConfig)}
      seen={
        settings.widgetSeenAt && settings.widgetSeenOrigin
          ? {
              host: new URL(settings.widgetSeenOrigin).host,
              at: settings.widgetSeenAt.toLocaleDateString("hr-HR"),
            }
          : null
      }
    />
  );
}

export const dynamic = "force-dynamic";
