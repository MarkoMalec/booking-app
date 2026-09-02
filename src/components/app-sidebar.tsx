"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Code2,
  Hourglass,
  ContactRound,
  KeyRound,
  LayoutDashboard,
  Mail,
  MailWarning,
  MapPinned,
  Palette,
  Repeat2,
  Scissors,
  Settings2,
  Sparkles,
  UsersRound,
} from "lucide-react";

import { LocationSwitcher } from "~/components/admin/LocationSwitcher";
import { NavMain, type NavItem } from "~/components/nav-main";
import { NavSetupWizard } from "~/components/nav-setup-wizard";
import { SETUP_WIZARD_PATH } from "~/lib/setup-wizard/paths";
import { NavUser } from "~/components/nav-user";
import { resolveActiveNavUrl } from "~/lib/admin/routes";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "~/components/ui/sidebar";

export function AppSidebar({
  user,
  businessSlug,
  businessName,
  locations,
  canUseAllLocations,
  canManageTeam,
  canManageSchedules,
  canViewClients,
  canViewWaitlist,
  waitlistOpenCount,
  canViewNotifications,
  notificationFailureCount,
  canManageSettings,
  canManageServices,
  canManageBusinessSettings,
  canManageLocations,
  canManagePermissions,
  canManageTransfers,
  setupWizard,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: { name?: string | null; email?: string | null; image?: string | null };
  businessSlug: string;
  businessName?: string;
  locations: Array<{ id: string; name: string; slug: string }>;
  canUseAllLocations: boolean;
  canManageTeam: boolean;
  canManageSchedules: boolean;
  canViewClients: boolean;
  canViewWaitlist: boolean;
  /** Clients currently waiting at the active location, for the nav badge. */
  waitlistOpenCount: number;
  canViewNotifications: boolean;
  notificationFailureCount: number;
  canManageSettings: boolean;
  canManageServices: boolean;
  canManageBusinessSettings: boolean;
  canManageLocations: boolean;
  canManagePermissions: boolean;
  canManageTransfers: boolean;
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
  const url = (path = "") => `${base}${path}`;
  /**
   * Grouped by how often a group is opened, not by which table it edits.
   *
   * "Svakodnevni rad" is what a receptionist touches every shift; scheduling
   * the team lives with the team; anything set once and rarely revisited sits
   * in "Postavke" at the bottom. Nothing nests unless the child is a filtered
   * view of its parent, which keeps one entry — and only one — highlighted.
   */
  const workspaceItems: NavItem[] = [
    {
      title: "Pregled",
      url: base,
      icon: LayoutDashboard,
    },
    {
      title: "Kalendar",
      url: url("/termini/kalendar"),
      icon: CalendarDays,
    },
    ...(canViewWaitlist
      ? [
          {
            title: "Lista čekanja",
            url: url("/lista-cekanja"),
            icon: Hourglass,
            badge: waitlistOpenCount > 0 ? waitlistOpenCount : undefined,
          },
        ]
      : []),
    ...(canViewClients
      ? [
          {
            title: "Klijenti",
            url: url("/klijenti"),
            icon: ContactRound,
          },
        ]
      : []),
    // Sits with the daily work rather than in Postavke: an undelivered message
    // is something to act on today, not a setting to revisit.
    ...(canViewNotifications
      ? [
          {
            title: "Obavijesti",
            url: url("/obavijesti"),
            icon: MailWarning,
            badge:
              notificationFailureCount > 0
                ? notificationFailureCount
                : undefined,
          },
        ]
      : []),
  ];
  const teamItems: NavItem[] = [
    ...(canManageTeam
      ? [
          {
            title: "Djelatnici",
            url: url("/djelatnici"),
            icon: UsersRound,
          },
        ]
      : []),
    ...(canManageSchedules
      ? [
          {
            title: "Planer smjena",
            url: url("/smjene"),
            icon: CalendarClock,
          },
          {
            title: "Odsutnosti",
            url: url("/odsutnosti"),
            icon: CalendarOff,
            items: [
              {
                title: "Godišnji odmori",
                url: url("/odsutnosti?type=VACATION"),
              },
              {
                title: "Bolovanja",
                url: url("/odsutnosti?type=SICKNESS"),
              },
            ],
          },
        ]
      : []),
    ...(canManageTransfers
      ? [
          {
            title: "Transferi djelatnika",
            url: url("/transferi"),
            icon: Repeat2,
          },
        ]
      : []),
  ];
  const businessItems: NavItem[] = [
    ...(canManageLocations
      ? [
          {
            title: "Lokacije",
            url: url("/lokacije"),
            icon: MapPinned,
          },
        ]
      : []),
    ...(canManageServices || canManageBusinessSettings
      ? [
          {
            title: "Usluge i kategorije",
            url: url("/postavke/poslovanje/usluge"),
            icon: Scissors,
          },
        ]
      : []),
    ...(canManageSettings
      ? [
          {
            title: "Radno vrijeme",
            url: url("/postavke/poslovanje/raspored"),
            icon: CalendarClock,
          },
        ]
      : []),
  ];
  const onlineBookingItems: NavItem[] = canManageBusinessSettings
    ? [
        {
          title: "Izgled forme",
          url: url("/postavke/booking"),
          icon: Palette,
        },
        {
          title: "Instalacija widgeta",
          url: url("/postavke/widget"),
          icon: Code2,
        },
      ]
    : [];
  const settingsItems: NavItem[] = [
    ...(canManageBusinessSettings
      ? [
          {
            title: "Podaci o poslovanju",
            url: url("/postavke/poslovanje"),
            icon: BriefcaseBusiness,
          },
          {
            title: "Identitet",
            url: url("/postavke/poslovanje/identitet"),
            icon: Sparkles,
          },
          {
            title: "E-mail predlošci",
            url: url("/postavke/poslovanje/email-predlosci"),
            icon: Mail,
          },
        ]
      : []),
    ...(canManagePermissions
      ? [
          {
            title: "Uloge i ovlasti",
            url: url("/ovlasti"),
            icon: KeyRound,
          },
        ]
      : []),
  ];
  const canOpenSettings =
    canManageSettings ||
    canManageServices ||
    canManageBusinessSettings ||
    canManageTeam;
  const allSettingsItems: NavItem[] = canOpenSettings
    ? [
        {
          title: "Sve postavke",
          url: url("/postavke"),
          icon: Settings2,
        },
        ...settingsItems,
      ]
    : settingsItems;

  const groups = [
    { label: "Svakodnevni rad", items: workspaceItems },
    { label: "Tim", items: teamItems },
    { label: "Poslovanje", items: businessItems },
    { label: "Online rezervacije", items: onlineBookingItems },
    { label: "Postavke", items: allSettingsItems },
  ];
  // Resolved once across every group: a group on its own cannot tell that a
  // deeper page belongs to an entry in a different group.
  // The guide is not in any group, but it must still be one of the candidates:
  // left out, `/vodic` would fall back to its nearest ancestor and light up
  // "Pregled" instead.
  const wizardUrl = url(`/${SETUP_WIZARD_PATH}`);
  const activeUrl = resolveActiveNavUrl(pathname, searchParams.toString(), [
    ...(setupWizard ? [wizardUrl] : []),
    ...groups.flatMap((group) =>
      group.items.flatMap((item) => [
        item.url,
        ...(item.items?.map((subItem) => subItem.url) ?? []),
      ]),
    ),
  ]);

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <strong className="text-2xl">
          sloth<span className="text-sidebar-accent">.</span>
        </strong>
        <LocationSwitcher
          businessSlug={businessSlug}
          businessName={businessName ?? "Poslovanje"}
          locations={locations}
          canUseAll={canUseAllLocations}
        />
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
        <NavUser
          user={{
            name: user.name ?? "Korisnik",
            email: user.email ?? "",
            avatar: user.image ?? "/assets/logo.png",
          }}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
