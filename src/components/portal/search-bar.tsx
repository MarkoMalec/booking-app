"use client";

import { ArrowRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "~/lib/utils";
import { popularServiceNames } from "~/lib/portal/search";
import { CityPicker } from "./city-picker";
import { usePortalSearch } from "./search-context";

const FALLBACK_HINTS = ["Manikura", "Muško šišanje", "Masaža", "Pedikura", "Njega lica"];

/**
 * The search pill. It looks like an input but opens the portal search dialog,
 * which is where typing actually happens — one search experience everywhere.
 *
 * - `hero`: large, with a rotating hint and the call-to-action button.
 * - `compact`: header-sized, for page chrome.
 */
export function PortalSearchBar({
  variant = "hero",
  className,
}: {
  variant?: "hero" | "compact";
  className?: string;
}) {
  const { index, openSearch } = usePortalSearch();
  const hints = useMemo(() => {
    const names = popularServiceNames(index.listings, 6);
    return names.length >= 3 ? names : FALLBACK_HINTS;
  }, [index.listings]);
  const [hint, setHint] = useState(0);

  useEffect(() => {
    if (variant !== "hero") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setHint((value) => (value + 1) % hints.length),
      2600,
    );
    return () => window.clearInterval(timer);
  }, [hints.length, variant]);

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex h-11 items-center rounded-full border border-sloth-ink/10 bg-white/80 pl-1 pr-1 shadow-[0_6px_20px_-14px_rgba(24,49,38,0.5)] backdrop-blur-sm",
          className,
        )}
      >
        <button
          type="button"
          onClick={() => openSearch()}
          className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-full pl-3 pr-2 text-left text-sm text-sloth-ink/50 transition-colors hover:text-sloth-ink/70 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
          aria-label="Pretraži salone i usluge"
        >
          <Search className="h-4 w-4 shrink-0 text-sloth-ink" aria-hidden="true" />
          <span className="truncate">Salon, usluga ili adresa…</span>
          <kbd className="ml-auto hidden rounded-md border border-sloth-ink/10 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sloth-ink/40 lg:inline">
            ⌘K
          </kbd>
        </button>
        <span className="mx-1 hidden h-5 w-px bg-sloth-ink/10 sm:block" aria-hidden="true" />
        <CityPicker size="sm" className="hidden sm:inline-flex" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative flex h-16 w-full items-center rounded-full bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(24,49,38,0.45),0_0_0_1px_rgba(24,49,38,0.06)] transition-shadow hover:shadow-[0_30px_70px_-24px_rgba(24,49,38,0.5),0_0_0_1px_rgba(216,111,61,0.35)] sm:h-18",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => openSearch()}
        className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-full pl-4 pr-2 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay sm:pl-5"
        aria-label="Pretraži salone i usluge"
      >
        <Search className="h-5 w-5 shrink-0 text-sloth-ink" aria-hidden="true" />
        <span className="flex min-w-0 flex-col">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/40">
            Što vam treba?
          </span>
          <span className="relative h-6 overflow-hidden text-base text-sloth-ink/75 sm:text-lg">
            <span
              key={hint}
              className="block truncate duration-500 animate-in fade-in-0 slide-in-from-bottom-3"
            >
              {hints[hint % hints.length]}…
            </span>
          </span>
        </span>
      </button>
      <span className="mx-1 hidden h-8 w-px bg-sloth-ink/10 sm:block" aria-hidden="true" />
      <CityPicker className="hidden sm:inline-flex" />
      <button
        type="button"
        onClick={() => openSearch()}
        className="ml-1 inline-flex h-full shrink-0 items-center gap-2 rounded-full bg-sloth-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-sloth-clay focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2 sm:px-6"
        aria-label="Otvori pretragu"
      >
        <span className="hidden sm:inline">Pronađi termin</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
