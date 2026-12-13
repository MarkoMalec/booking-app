"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronsUpDown,
  MapPin,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { useSidebar } from "~/components/ui/sidebar";

type LocationOption = { id: string; name: string; slug: string };

export function LocationSwitcher({
  businessSlug,
  businessName,
  locations,
  canUseAll,
  variant = "sidebar",
}: {
  businessSlug: string;
  businessName: string;
  locations: LocationOption[];
  canUseAll: boolean;
  /** "chip": the compact trigger in the page header, next to the breadcrumb. */
  variant?: "sidebar" | "chip";
}) {
  const { isMobile, setOpenMobile } = useSidebar();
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
    <DropdownMenu>
      <DropdownMenuTrigger render={variant === "chip" ? (
                    <Button variant="outline" size="sm" className="shrink-0 bg-card">
                      <MapPin className="size-3.5" />
                      <span className="max-w-40 truncate">
                        {active?.name ?? "Sve lokacije"}
                      </span>
                      <ChevronDown className="size-3.5 text-muted-foreground" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      className="h-auto w-full justify-start gap-3 px-2 py-2 text-left"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                        {active ? (
                          <MapPin className="size-4" />
                        ) : (
                          <Building2 className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs text-muted-foreground">
                          {businessName}
                        </span>
                        <span className="block truncate text-sm font-semibold">
                          {active?.name ?? "Sve lokacije"}
                        </span>
                      </span>
                      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                    </Button>
                  )} />
      <DropdownMenuContent
        className="w-[min(16rem,calc(100vw-2rem))]"
        align={variant === "chip" ? "end" : "start"}
        side={isMobile || variant === "chip" ? "bottom" : "right"}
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
