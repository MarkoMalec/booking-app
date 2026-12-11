import { LocationSettingsNav } from "~/components/admin/location-settings/LocationSettingsNav";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";

/**
 * Everything one location decides about its own time.
 *
 * This used to be a single page called "raspored" holding opening hours,
 * booking rules, cancellation and the waiting list at once — a name that
 * described none of it and a screen nobody could scan. Each decision now has
 * a real route of its own, so it can be linked to, bookmarked and reached
 * from the sidebar, while the shell below keeps them recognisably one place.
 */
export default async function LocationSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;

  if (
    !location ||
    !hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          Odaberite lokaciju koju vodite
        </h1>
        <p className="mt-2 text-muted-foreground">
          Radno vrijeme i booking pravila uvijek pripadaju jednoj lokaciji.
          Odaberite je u izborniku na vrhu bočne navigacije.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 pb-12">
      <header>
        <p className="text-sm font-medium text-primary">Postavke lokacije</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          {location.name}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Kada je lokacija otvorena, što se smije rezervirati online i što se
          događa kad se termin oslobodi. Vrijedi samo za ovu lokaciju.
        </p>
      </header>
      <LocationSettingsNav />
      <main className="min-w-0">{children}</main>
    </div>
  );
}
