import { LocationRequired } from "~/components/admin/page/LocationRequired";
import { ManagedLocationCountProvider } from "~/components/admin/settings/SettingsForm";
import { LocationSettingsHeader } from "~/components/admin/location-settings/LocationSettingsHeader";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";

/**
 * Everything one location decides about itself: contact, hours, booking rules,
 * cancellation and the waiting list. Each is its own route, listed under the
 * location in the settings menu; this shell only checks access and names the
 * page.
 */
export default async function LocationSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  const managed = context.locations.filter((candidate) =>
    hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId: context.business.id,
      locationId: candidate.id,
    }),
  );

  if (!location || !managed.some((candidate) => candidate.id === location.id)) {
    return (
      <LocationRequired
        destination="location-settings"
        reason="Radno vrijeme i pravila rezervacija uvijek pripadaju jednoj lokaciji koju vodite."
        businessSlug={context.business.slug}
        path="postavke/lokacija"
        locations={managed}
      />
    );
  }

  return (
    <>
      <LocationSettingsHeader locationName={location.name} />
      <ManagedLocationCountProvider value={managed.length}>
        {children}
      </ManagedLocationCountProvider>
    </>
  );
}
