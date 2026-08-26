"use client";

import * as React from "react";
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

const everydayNavigation = [
  {
    title: "Pregled",
    url: "/admin",
    icon: LayoutDashboard,
  },
  {
    title: "Kalendar",
    url: "/admin/termini/kalendar",
    icon: CalendarDays,
  },
];

export function AppSidebar({
  user,
  businessName,
  locations,
  activeLocationId,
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
  businessName?: string;
  locations: Array<{ id: string; name: string; slug: string }>;
  activeLocationId: string | null;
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
  const workspaceItems = [
    ...everydayNavigation,
    ...(canManageSchedules
      ? [
          {
            title: "Planer smjena",
            url: "/admin/smjene",
            icon: CalendarClock,
          },
          {
            title: "Odsutnosti",
            url: "/admin/odsutnosti",
            icon: CalendarOff,
            items: [
              {
                title: "Godišnji odmori",
                url: "/admin/odsutnosti?type=VACATION",
              },
              {
                title: "Bolovanja",
                url: "/admin/odsutnosti?type=SICKNESS",
              },
            ],
          },
        ]
      : []),
    ...(canViewClients
      ? [
          {
            title: "Klijenti",
            url: "/admin/klijenti",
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
            url: "/admin/djelatnici",
            icon: UsersRound,
          },
        ]
      : []),
    ...(canManageTransfers
      ? [
          {
            title: "Transferi djelatnika",
            url: "/admin/transferi",
            icon: Repeat2,
          },
        ]
      : []),
    ...(canManagePermissions
      ? [
          {
            title: "Uloge i ovlasti",
            url: "/admin/ovlasti",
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
            url: "/admin/lokacije",
            icon: MapPinned,
          },
        ]
      : []),
    ...(canManageServices || canManageBusinessSettings
      ? [
          {
            title: "Usluge i kategorije",
            url: "/admin/postavke/salon/usluge",
            icon: Scissors,
          },
        ]
      : []),
    ...(canManageSettings
      ? [
          {
            title: "Radno vrijeme",
            url: "/admin/postavke/salon/raspored",
            icon: CalendarClock,
          },
        ]
      : []),
    ...(canManageBusinessSettings
      ? [
          {
            title: "Podaci o poslovanju",
            url: "/admin/postavke/salon",
            icon: BriefcaseBusiness,
          },
        ]
      : []),
  ];
  const onlineBookingItems = canManageBusinessSettings
    ? [
        {
          title: "Izgled forme",
          url: "/admin/postavke/booking",
          icon: Palette,
        },
        {
          title: "Instalacija widgeta",
          url: "/admin/postavke/widget",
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
        <LocationSwitcher
          businessName={businessName ?? "Poslovanje"}
          locations={locations}
          activeLocationId={activeLocationId}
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
                url: "/admin/postavke",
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
