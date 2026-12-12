"use client";

import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import type { PortalBusinessType, PortalListing } from "~/lib/portal/types";
import { Carousel } from "./carousel";
import { ListingCard } from "./listing-card";
import { usePortalSearch } from "./search-context";

export type PortalRailOrder = "recommended" | "newest";

/**
 * A titled carousel of listings, drawn from the shared portal index.
 *
 * Follows the city picked in search, so changing the city re-scopes every
 * rail on the page at once. Renders nothing when it would be empty — or
 * would only repeat cards a larger rail already shows (`minItems`).
 *
 * ```tsx
 * <PortalListingRail title="Saloni za nokte" type="NAIL_SALON" />
 * ```
 */
export function PortalListingRail({
  title,
  eyebrow,
  description,
  type,
  order = "recommended",
  limit = 12,
  minItems = 1,
  ignoreCity = false,
  className,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  type?: PortalBusinessType;
  order?: PortalRailOrder;
  limit?: number;
  minItems?: number;
  ignoreCity?: boolean;
  className?: string;
}) {
  const { index, city, openSearch } = usePortalSearch();

  const listings = useMemo(() => {
    const scoped = index.listings.filter(
      (listing) =>
        (!type || listing.type === type) &&
        (ignoreCity || !city || listing.city === city),
    );
    const sorted = [...scoped].sort((a: PortalListing, b: PortalListing) =>
      order === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : b.serviceCount - a.serviceCount ||
          b.workerCount - a.workerCount ||
          a.name.localeCompare(b.name, "hr"),
    );
    return sorted.slice(0, limit);
  }, [index.listings, type, order, limit, city, ignoreCity]);

  if (listings.length < minItems || listings.length === 0) return null;

  return (
    <section className={className} aria-label={title}>
      <Carousel
        label={title}
        header={
          <div>
            {eyebrow && (
              <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-sloth-ink/45">
                <span className="h-1.5 w-1.5 rounded-full bg-sloth-clay" aria-hidden="true" />
                {eyebrow}
              </p>
            )}
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 className="text-2xl font-semibold tracking-[-0.04em] text-sloth-ink sm:text-3xl">
                {title}
              </h2>
              <button
                type="button"
                onClick={() => openSearch({ type: type ?? null })}
                className="group inline-flex items-center gap-1 text-sm font-semibold text-sloth-clay focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
              >
                Prikaži sve
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </div>
            {description && (
              <p className="mt-1 max-w-xl text-sm text-sloth-ink/55">{description}</p>
            )}
          </div>
        }
      >
        {listings.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            className="w-[78vw] max-w-[320px] shrink-0 snap-start sm:w-[300px]"
          />
        ))}
      </Carousel>
    </section>
  );
}
