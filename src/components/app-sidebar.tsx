"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Settings2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { LocationSwitcher } from "~/components/admin/LocationSwitcher";
import {
  SettingsNav,
  type SettingsNavGroup,
  type SettingsNavLink,
} from "~/components/admin/settings/SettingsNav";
import { NavMain, type NavItem } from "~/components/nav-main";
import { NavSetupWizard } from "~/components/nav-setup-wizard";
import { SETUP_WIZARD_PATH } from "~/lib/setup-wizard/paths";
import { NavUser } from "~/components/nav-user";
import { CommandPaletteTrigger } from "~/components/admin/command-palette";
import { MobileNavIsland } from "~/components/admin/MobileNavIsland";
import { SlothWordmark } from "~/components/admin/SlothWordmark";
import { resolveActiveNavUrl } from "~/lib/admin/routes";
import {
  MOBILE_TAB_COUNT,
  MOBILE_TAB_IDS,
  NAV_GROUP_LABELS,
  visibleNavGroups,
  type NavCapabilities,
} from "~/lib/admin/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "~/components/ui/sidebar";

export function AppSidebar({
  user,
  businessSlug,
  businessName,
  locations,
  canUseAllLocations,
  waitlistOpenCount,
  notificationFailureCount,
  setupWizard,
  capabilities,
  settingsNav,
  twoFactorEnabled,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: { name?: string | null; email?: string | null; image?: string | null };
  /** Off: the account menu carries a dot until two-step sign-in is on. */
  twoFactorEnabled: boolean;
  businessSlug: string;
  businessName?: string;
  locations: Array<{ id: string; name: string; slug: string }>;
  canUseAllLocations: boolean;
  /** Clients currently waiting at the active location, for the nav badge. */
  waitlistOpenCount: number;
  notificationFailureCount: number;
  capabilities: NavCapabilities;
  /** The settings menu, which replaces the main menu on settings pages. */
  settingsNav: { home: SettingsNavLink; groups: SettingsNavGroup[] } | null;
  /**
   * Present only while the setup guide is active for this business. Absent —
   * finished, dismissed, or the reader cannot manage business settings — and
   * the entry simply is not in the menu.
   */
  setupWizard: {
    requiredRemaining: number;
    resolvedTasks: number;
    totalTasks: number;
  } | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeLocationSlug = pathname.split("/").filter(Boolean)[2];
  const locationSlug =
    routeLocationSlug &&
    (routeLocationSlug === "all" ||
      locations.some((location) => location.slug === routeLocationSlug))
      ? routeLocationSlug
      : (locations[0]?.slug ?? "all");
  // Settings pages swap the main menu for the settings menu and a way back,
  // so settings get the full content width instead of a second menu column.
  const inSettings =
    !!settingsNav && pathname.split("/").filter(Boolean)[3] === "postavke";
  const base = `/admin/${encodeURIComponent(businessSlug)}/${encodeURIComponent(locationSlug)}`;
  const url = (path: string) => (path ? `${base}/${path}` : base);

  /**
   * Badges are the one thing the shared registry cannot know: they are counts
   * from this request, not properties of a route.
   */
  const badges: Record<string, number | undefined> = {
    waitlist: waitlistOpenCount > 0 ? waitlistOpenCount : undefined,
    notifications:
      notificationFailureCount > 0 ? notificationFailureCount : undefined,
  };

  const visibleGroups = visibleNavGroups(capabilities);
  const groups = visibleGroups
    .filter((group) => group.id !== "postavke")
    .map((group) => ({
      label: group.label,
      items: group.destinations.map((destination): NavItem => ({
        id: destination.id,
        title: destination.label,
        shortTitle: destination.shortLabel,
        url: url(destination.path),
        icon: destination.icon,
        badge: badges[destination.id],
      })),
    }));
  // Every configuration page sits behind this one entry and its own menu.
  const settings = visibleGroups.some((group) => group.id === "postavke")
    ? {
        title: NAV_GROUP_LABELS.postavke,
        url: url("postavke"),
        icon: Settings2,
      }
    : null;

  // Resolved once across every group: a group on its own cannot tell that a
  // deeper page belongs to an entry in a different group.
  // The guide is not in any group, but it must still be one of the candidates:
  // left out, `/vodic` would fall back to its nearest ancestor and light up
  // "Pregled" instead.
  const wizardUrl = url(SETUP_WIZARD_PATH);
  const activeUrl = resolveActiveNavUrl(pathname, searchParams.toString(), [
    ...(setupWizard ? [wizardUrl] : []),
    ...groups.flatMap((group) => group.items.map((item) => item.url)),
    ...(settings ? [settings.url] : []),
  ]);

  const items = groups.flatMap((group) => group.items);
  const tabs = MOBILE_TAB_IDS.flatMap((id) =>
    items.filter((item) => item.id === id),
  ).slice(0, MOBILE_TAB_COUNT);

  return (
    <>
      <MobileNavIsland
        tabs={tabs}
        activeUrl={activeUrl}
        moreBadge={
          !!setupWizard ||
          !twoFactorEnabled ||
          items.some((item) => item.badge && !tabs.includes(item))
        }
      />
      <Sidebar variant="inset" {...props}>
        <SidebarHeader>
          {/* On phones this is the "Više" sheet: a menu, so no logo. */}
          <SlothWordmark className="my-2 gap-3 text-3xl max-lg:hidden" />
          {inSettings ? (
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Natrag na nadzornu ploču"
                  render={<Link href={url("")} />}
                  className="active:scale-[0.97]"
                >
                  <ArrowLeft />
                  <span>Natrag na nadzornu ploču</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          ) : (
            <LocationSwitcher
              businessSlug={businessSlug}
              businessName={businessName ?? "Poslovanje"}
              locations={locations}
              canUseAll={canUseAllLocations}
              canCreate={capabilities.canCreateLocations}
            />
          )}
          <CommandPaletteTrigger />
        </SidebarHeader>
        <SidebarContent>
          {inSettings && settingsNav ? (
            <div className="px-2 py-2">
              <SettingsNav
                home={settingsNav.home}
                groups={settingsNav.groups}
              />
            </div>
          ) : (
            <>
              {setupWizard && (
                <NavSetupWizard
                  href={wizardUrl}
                  isActive={activeUrl === wizardUrl}
                  requiredRemaining={setupWizard.requiredRemaining}
                  resolvedTasks={setupWizard.resolvedTasks}
                  totalTasks={setupWizard.totalTasks}
                />
              )}
              {groups.map(
                (group) =>
                  group.items.length > 0 && (
                    <NavMain
                      key={group.label}
                      label={group.label}
                      items={group.items}
                      activeUrl={activeUrl}
                    />
                  ),
              )}
            </>
          )}
        </SidebarContent>
        <SidebarFooter>
          {settings && !inSettings && (
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={settings.title}
                  isActive={activeUrl === settings.url}
                  render={<Link href={settings.url} />}
                >
                  <settings.icon />
                  <span>{settings.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          )}
          <NavUser
            accountHref={`${base}/racun`}
            twoFactorEnabled={twoFactorEnabled}
            user={{
              name: user.name ?? "Korisnik",
              email: user.email ?? "",
              avatar: user.image ?? "/assets/logo.png",
            }}
          />
        </SidebarFooter>
      </Sidebar>
    </>
  );
}
