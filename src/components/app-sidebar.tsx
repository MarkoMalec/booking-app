"use client";

import * as React from "react";
import Link from "next/link";
import { Settings2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { LocationSwitcher } from "~/components/admin/LocationSwitcher";
import { NavMain, type NavItem } from "~/components/nav-main";
import { NavSetupWizard } from "~/components/nav-setup-wizard";
import { SETUP_WIZARD_PATH } from "~/lib/setup-wizard/paths";
import { NavUser } from "~/components/nav-user";
import { CommandPaletteTrigger } from "~/components/admin/command-palette";
import { MobileNavIsland } from "~/components/admin/MobileNavIsland";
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
import Image from "next/image";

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
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: { name?: string | null; email?: string | null; image?: string | null };
  businessSlug: string;
  businessName?: string;
  locations: Array<{ id: string; name: string; slug: string }>;
  canUseAllLocations: boolean;
  /** Clients currently waiting at the active location, for the nav badge. */
  waitlistOpenCount: number;
  notificationFailureCount: number;
  capabilities: NavCapabilities;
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
          items.some((item) => item.badge && !tabs.includes(item))
        }
      />
      <Sidebar variant="inset" {...props}>
        <SidebarHeader>
          {/* On phones this is the "Više" sheet: a menu, so no logo. */}
          <strong className="my-2 text-3xl max-lg:hidden">
            <span className="flex items-center gap-3">
              <Image
                src="/assets/logo/sloth-3-white.svg"
                alt=""
                width={38}
                height={36}
                priority
              />
              <span>
                sloth
                <span className="text-sidebar-accent">.</span>
              </span>
            </span>
          </strong>
          <LocationSwitcher
            businessSlug={businessSlug}
            businessName={businessName ?? "Poslovanje"}
            locations={locations}
            canUseAll={canUseAllLocations}
            canCreate={capabilities.canCreateLocations}
          />
          <CommandPaletteTrigger />
        </SidebarHeader>
        <SidebarContent>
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
        </SidebarContent>
        <SidebarFooter>
          {settings && (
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
