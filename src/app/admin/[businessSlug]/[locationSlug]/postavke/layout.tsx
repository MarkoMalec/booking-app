import { PageContainer } from "~/components/admin/page/PageContainer";
import {
  SettingsNav,
  type SettingsNavGroup,
} from "~/components/admin/settings/SettingsNav";
import { navCapabilities } from "~/lib/admin/capabilities";
import {
  SETTINGS_SECTION_LABELS,
  destinationById,
  visibleNavGroups,
  type SettingsSectionId,
} from "~/lib/admin/navigation";
import { adminPath } from "~/lib/admin/routes";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";

/**
 * The settings area: its own menu on the left, the page on the right.
 *
 * Locations are objects in the menu, each with its own pages, linked through
 * that location's URL: editing Trešnjevka's hours never depends on what the
 * sidebar switcher has selected. On phones the menu is hidden and "Sve
 * postavke" (the breadcrumb's Postavke) is the index.
 */
export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getDashboardPageContext();
  const slug = context.activeLocation?.slug ?? "all";
  const href = (locationSlug: string, path: string) =>
    adminPath(context.business.slug, locationSlug, path);

  const settings =
    visibleNavGroups(navCapabilities(context)).find(
      (group) => group.id === "postavke",
    )?.destinations ?? [];
  const locationPages =
    destinationById("location-settings").destination.children!;
  const managedLocations = context.locations.filter((location) =>
    hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    }),
  );

  const groups: SettingsNavGroup[] = (
    Object.keys(SETTINGS_SECTION_LABELS) as SettingsSectionId[]
  )
    .map((section) => {
      const inSection = settings.filter(
        (destination) => destination.section === section,
      );
      return {
        label: SETTINGS_SECTION_LABELS[section],
        links: inSection
          .filter((destination) => destination.id !== "location-settings")
          .map((destination) =>
            destination.id === "locations"
              ? {
                  label: "Sve lokacije",
                  href: href(slug, destination.path),
                  meta: String(context.locations.length),
                }
              : {
                  label: destination.label,
                  href: href(slug, destination.path),
                },
          ),
        locations: inSection.some(
          (destination) => destination.id === "location-settings",
        )
          ? managedLocations.map((location) => ({
              name: location.name,
              href: href(location.slug, "postavke/lokacija"),
              pages: locationPages.map((page) => ({
                label: page.label,
                href: href(location.slug, page.path),
              })),
            }))
          : undefined,
      };
    })
    .filter((group) => group.links.length > 0 || group.locations?.length);

  return (
    <PageContainer className="md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-8 md:space-y-0">
      <aside className="hidden md:sticky md:top-0 md:block">
        <SettingsNav
          home={{ label: "Pregled postavki", href: href(slug, "postavke") }}
          groups={groups}
        />
      </aside>
      <div className="min-w-0 space-y-6">{children}</div>
    </PageContainer>
  );
}
