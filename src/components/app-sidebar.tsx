"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Code2,
  ContactRound,
  KeyRound,
  LayoutDashboard,
  MapPinned,
  Palette,
  Repeat2,
  Scissors,
  Settings2,
  UsersRound,
} from "lucide-react";

import { LocationSwitcher } from "~/components/admin/LocationSwitcher";
import { NavMain } from "~/components/nav-main";
import { NavUser } from "~/components/nav-user";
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
  canManageSettings,
  canManageServices,
  canManageBusinessSettings,
  canManageLocations,
  canManagePermissions,
  canManageTransfers,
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
  canManageSettings: boolean;
  canManageServices: boolean;
  canManageBusinessSettings: boolean;
  canManageLocations: boolean;
  canManagePermissions: boolean;
  canManageTransfers: boolean;
}) {
  const pathname = usePathname();
  const routeLocationSlug = pathname.split("/").filter(Boolean)[2];
  const locationSlug =
    routeLocationSlug &&
    (routeLocationSlug === "all" ||
      locations.some((location) => location.slug === routeLocationSlug))
      ? routeLocationSlug
      : (locations[0]?.slug ?? "all");
  const base = `/admin/${encodeURIComponent(businessSlug)}/${encodeURIComponent(locationSlug)}`;
  const url = (path = "") => `${base}${path}`;
  const everydayNavigation = [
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
  ];
  const workspaceItems = [
    ...everydayNavigation,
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
    ...(canViewClients
      ? [
          {
            title: "Klijenti",
            url: url("/klijenti"),
            icon: ContactRound,
          },
        ]
      : []),
  ];
  const teamItems = [
    ...(canManageTeam
      ? [
          {
            title: "Djelatnici",
            url: url("/djelatnici"),
            icon: UsersRound,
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
  const businessItems = [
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
            url: url("/postavke/salon/usluge"),
            icon: Scissors,
          },
        ]
      : []),
    ...(canManageSettings
      ? [
          {
            title: "Radno vrijeme",
            url: url("/postavke/salon/raspored"),
            icon: CalendarClock,
          },
        ]
      : []),
    ...(canManageBusinessSettings
      ? [
          {
            title: "Postavke poslovanja",
            url: url("/postavke/salon"),
            icon: BriefcaseBusiness,
            items: [
              {
                title: "Identitet",
                url: url("/postavke/salon/identitet"),
              },
              {
                title: "E-mail predlošci",
                url: url("/postavke/salon/email-predlosci"),
              },
            ],
          },
        ]
      : []),
  ];
  const onlineBookingItems = canManageBusinessSettings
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
  const canOpenSettings =
    canManageSettings ||
    canManageServices ||
    canManageBusinessSettings ||
    canManageTeam;

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <strong className="text-2xl">Sloth<span className="text-sidebar-accent">.</span></strong>
        <LocationSwitcher
          businessSlug={businessSlug}
          businessName={businessName ?? "Poslovanje"}
          locations={locations}
          canUseAll={canUseAllLocations}
        />
      </SidebarHeader>
      <SidebarContent>
        <NavMain label="Svakodnevni rad" items={workspaceItems} />
        {teamItems.length > 0 && <NavMain label="Tim" items={teamItems} />}
        {businessItems.length > 0 && (
          <NavMain label="Poslovanje" items={businessItems} />
        )}
        {onlineBookingItems.length > 0 && (
          <NavMain label="Online rezervacije" items={onlineBookingItems} />
        )}
        {canOpenSettings && (
          <NavMain
            label="Postavke"
            items={[
              {
                title: "Sve postavke",
                url: url("/postavke"),
                icon: Settings2,
              },
            ]}
          />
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
