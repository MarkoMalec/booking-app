"use client";

import { Check, ChevronDown, MapPin } from "lucide-react";
import { useState } from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "~/lib/utils";
import { pluralHr } from "~/lib/portal/types";
import { usePortalSearch } from "./search-context";

/** City scope shared by every search surface; remembered per browser. */
export function CityPicker({
  className,
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md";
}) {
  const { index, city, setCity } = usePortalSearch();
  const [open, setOpen] = useState(false);
  const options: Array<{ name: string | null; count: number }> = [
    { name: null, count: index.listings.length },
    ...index.cities,
  ];

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger
        className={cn(
          "inline-flex max-w-44 items-center gap-1.5 rounded-full font-semibold text-sloth-ink transition-colors hover:bg-sloth-ink/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay",
          size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm",
          className,
        )}
        aria-label={`Grad: ${city ?? "svi gradovi"}`}
      >
        <MapPin className="h-4 w-4 shrink-0 text-sloth-clay" aria-hidden="true" />
        <span className="truncate">{city ?? "Svi gradovi"}</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 shrink-0 opacity-60 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner align="end" sideOffset={8} className="z-70">
        <PopoverPrimitive.Popup
          className="w-64 rounded-2xl border border-sloth-ink/10 bg-[#fffdf8] p-1.5 text-sloth-ink shadow-[0_24px_60px_-20px_rgba(24,49,38,0.35)] data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-open:zoom-in-95"
        >
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45">
            Gdje tražite?
          </p>
          <ul role="listbox" aria-label="Gradovi" className="max-h-72 overflow-y-auto">
            {options.map((option) => {
              const selected = option.name === city;
              return (
                <li key={option.name ?? "all"}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setCity(option.name);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-sloth-sand",
                      selected && "bg-sloth-sand font-semibold",
                    )}
                  >
                    <span className="truncate">{option.name ?? "Svi gradovi"}</span>
                    <span className="flex items-center gap-2 text-xs text-sloth-ink/45">
                      {option.count} {pluralHr(option.count, "salon", "salona", "salona")}
                      {selected && <Check className="h-4 w-4 text-sloth-clay" aria-hidden="true" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
