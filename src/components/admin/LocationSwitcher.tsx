"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronsUpDown, MapPin } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";

type LocationOption = { id: string; name: string; slug: string };

export function LocationSwitcher({
  businessName,
  locations,
  activeLocationId,
  canUseAll,
}: {
  businessName: string;
  locations: LocationOption[];
  activeLocationId: string | null;
  canUseAll: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const active = locations.find((location) => location.id === activeLocationId);

  const selectLocation = async (locationId: string) => {
    if (saving || locationId === (activeLocationId ?? "all")) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/context/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId }),
      });
      if (!response.ok) throw new Error("Location change failed");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto w-full justify-start gap-3 px-2 py-2 text-left"
          disabled={saving}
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
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start" side="right">
        <DropdownMenuLabel>Aktivna lokacija</DropdownMenuLabel>
        {canUseAll && (
          <DropdownMenuItem onSelect={() => void selectLocation("all")}>
            <Building2 className="size-4" />
            <span className="flex-1">Sve lokacije</span>
            {activeLocationId === null && <Check className="size-4" />}
          </DropdownMenuItem>
        )}
        {canUseAll && <DropdownMenuSeparator />}
        {locations.map((location) => (
          <DropdownMenuItem
            key={location.id}
            onSelect={() => void selectLocation(location.id)}
          >
            <MapPin className="size-4" />
            <span className="flex-1 truncate">{location.name}</span>
            {activeLocationId === location.id && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
