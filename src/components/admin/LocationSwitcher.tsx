"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Building2, Check, ChevronsUpDown, MapPin, Plus } from "lucide-react";
import { NewLocationDialog } from "~/components/admin/locations/NewLocationDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "~/components/ui/sidebar";

type LocationOption = { id: string; name: string; slug: string };

export function LocationSwitcher({
  businessSlug,
  businessName,
  locations,
  canUseAll,
  canCreate,
}: {
  businessSlug: string;
  businessName: string;
  locations: LocationOption[];
  canUseAll: boolean;
  canCreate: boolean;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [creating, setCreating] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const segments = pathname.split("/").filter(Boolean);
  const activeLocationSlug = segments[2] ?? "all";
  const active = locations.find(
    (location) => location.slug === activeLocationSlug,
  );
  const suffix = segments.slice(3).join("/");
  const query = searchParams.toString();
  const locationHref = (locationSlug: string) => {
    const path = `/admin/${encodeURIComponent(businessSlug)}/${encodeURIComponent(locationSlug)}${suffix ? `/${suffix}` : ""}`;
    return query ? `${path}?${query}` : path;
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          {/* A menu button like the nav items below it: same width, padding
              and sidebar hover colours. */}
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="bg-white/8 data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
              />
            }
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              {active ? <MapPin className="size-4" /> : <Building2 className="size-4" />}
            </span>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate text-xs opacity-60">{businessName}</span>
              <span className="truncate text-sm font-semibold">
                {active?.name ?? "Sve lokacije"}
              </span>
            </span>
            <ChevronsUpDown className="ml-auto size-4 shrink-0 opacity-60" />
          </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-[min(16rem,calc(100vw-2rem))]"
        align="start"
        side={isMobile ? "bottom" : "right"}
        sideOffset={isMobile ? 6 : 4}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Aktivna lokacija</DropdownMenuLabel>
        </DropdownMenuGroup>
        {canUseAll && (
          <DropdownMenuItem onClick={() => setOpenMobile(false)} render={<Link href={locationHref("all")} />}>
            <Building2 className="size-4" />
            <span className="flex-1">Sve lokacije</span>
            {activeLocationSlug === "all" && <Check className="size-4" />}
          </DropdownMenuItem>
        )}
        {canUseAll && <DropdownMenuSeparator />}
        {locations.map((location) => (
          <DropdownMenuItem key={location.id} onClick={() => setOpenMobile(false)} render={<Link href={locationHref(location.slug)} />}>
            <MapPin className="size-4" />
            <span className="flex-1 truncate">{location.name}</span>
            {activeLocationSlug === location.slug && (
              <Check className="size-4" />
            )}
          </DropdownMenuItem>
        ))}
        {canCreate && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                setOpenMobile(false);
                setCreating(true);
              }}
            >
              <span className="flex size-5 items-center justify-center rounded-md border border-dashed border-current/40">
                <Plus className="size-3.5" />
              </span>
              <span className="flex-1">Dodaj lokaciju</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
        </DropdownMenu>
        {canCreate && (
          <NewLocationDialog open={creating} onOpenChange={setCreating} />
        )}
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
