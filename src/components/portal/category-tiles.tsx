"use client";

import { cn } from "~/lib/utils";
import { PORTAL_BUSINESS_TYPES, PORTAL_TYPE_META } from "~/lib/portal/types";
import { BUSINESS_TYPE_TONES, BusinessTypeIcon } from "./business-type";
import { usePortalSearch } from "./search-context";

/**
 * Business-type shortcuts that open search pre-filtered. Types with no
 * listings are left out, so a visitor never lands on an empty result.
 *
 * - `chips`: a compact row, e.g. under a hero search bar.
 * - `tiles`: a grid of larger cards with a one-line description.
 */
export function PortalCategoryTiles({
  variant = "chips",
  className,
}: {
  variant?: "chips" | "tiles";
  className?: string;
}) {
  const { index, openSearch } = usePortalSearch();
  const counts = new Map<string, number>();
  for (const listing of index.listings) {
    counts.set(listing.type, (counts.get(listing.type) ?? 0) + 1);
  }
  const types = PORTAL_BUSINESS_TYPES.filter((type) => counts.has(type));
  if (types.length === 0) return null;

  if (variant === "chips") {
    return (
      <div className={cn("flex flex-wrap justify-center gap-2", className)}>
        {types.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => openSearch({ type })}
            className="inline-flex items-center gap-2 rounded-full border border-sloth-ink/10 bg-white/60 px-4 py-2 text-sm font-medium text-sloth-ink/75 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-sloth-ink/20 hover:bg-white hover:text-sloth-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
          >
            <BusinessTypeIcon type={type} className="h-4 w-4 text-sloth-clay" />
            {PORTAL_TYPE_META[type].label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6", className)}>
      {types.map((type) => {
        const tone = BUSINESS_TYPE_TONES[type];
        return (
          <button
            key={type}
            type="button"
            onClick={() => openSearch({ type })}
            className="group relative flex min-h-38 flex-col justify-between overflow-hidden rounded-[1.75rem] p-4 text-left transition-transform hover:-translate-y-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2 motion-reduce:hover:translate-y-0"
            style={{ background: `linear-gradient(150deg, ${tone.to}, ${tone.from})`, color: tone.ink }}
          >
            <span
              aria-hidden="true"
              className="absolute -right-8 -top-8 h-28 w-28 rounded-full border transition-transform duration-500 group-hover:scale-125"
              style={{ borderColor: tone.ring }}
            />
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/20 backdrop-blur-xs">
              <BusinessTypeIcon type={type} className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base font-semibold tracking-[-0.02em]">
                {PORTAL_TYPE_META[type].heading}
              </span>
              <span className="mt-0.5 block text-xs opacity-70">{PORTAL_TYPE_META[type].blurb}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
