import Link from "next/link";
import { ArrowUpRight, Users2 } from "lucide-react";
import { cn } from "~/lib/utils";
import {
  PORTAL_TYPE_META,
  formatPortalPrice,
  pluralHr,
  portalHref,
  type PortalListing,
} from "~/lib/portal/types";
import { BusinessTypeIcon } from "./business-type";
import { ListingCover } from "./listing-cover";
import { OpenStatus } from "./open-status";

/** The directory card: cover, name, place, price and a live open badge. */
export function ListingCard({
  listing,
  className,
}: {
  listing: PortalListing;
  className?: string;
}) {
  const meta = PORTAL_TYPE_META[listing.type];
  return (
    <Link
      href={portalHref(listing)}
      className={cn(
        "group flex flex-col rounded-[1.75rem] bg-white p-2 ring-1 ring-sloth-ink/[0.06] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(24,49,38,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay motion-reduce:hover:translate-y-0",
        className,
      )}
    >
      <ListingCover
        name={listing.name}
        type={listing.type}
        logoUrl={listing.logoUrl}
        className="aspect-[4/3] rounded-[1.35rem]"
        logoClassName="h-20 w-20 rounded-3xl text-2xl transition-transform duration-500 group-hover:scale-105 motion-reduce:group-hover:scale-100"
      >
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-sloth-ink shadow-sm backdrop-blur">
          <BusinessTypeIcon type={listing.type} className="h-3.5 w-3.5 text-sloth-clay" />
          {meta.label}
        </span>
        <span className="absolute right-3 top-3 grid h-9 w-9 translate-y-1 place-items-center rounded-full bg-sloth-ink text-white opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:opacity-100">
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="absolute bottom-3 left-3">
          <OpenStatus
            hours={listing.hours}
            timezone={listing.timezone}
            closures={listing.closures}
            variant="pill"
          />
        </span>
      </ListingCover>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold tracking-[-0.03em] text-sloth-ink">
              {listing.name}
            </h3>
            <p className="truncate text-sm text-sloth-ink/55">
              {listing.locationName ? `${listing.locationName} · ` : ""}
              {[listing.address, listing.city].filter(Boolean).join(", ") || meta.heading}
            </p>
          </div>
          {listing.minPrice !== null && (
            <p className="shrink-0 text-right leading-none">
              <span className="block text-[11px] text-sloth-ink/45">od</span>
              <span className="mt-1 block text-lg font-semibold tracking-[-0.02em] text-sloth-ink">
                {formatPortalPrice(listing.minPrice, listing.currency)}
              </span>
            </p>
          )}
        </div>
        <div className="mt-auto flex items-center gap-3 pt-4 text-xs text-sloth-ink/50">
          <span>
            {listing.serviceCount} {pluralHr(listing.serviceCount, "usluga", "usluge", "usluga")}
          </span>
          {listing.workerCount > 0 && (
            <>
              <span className="h-1 w-1 rounded-full bg-sloth-ink/20" aria-hidden="true" />
              <span className="inline-flex items-center gap-1">
                <Users2 className="h-3.5 w-3.5" aria-hidden="true" />
                {listing.workerCount}{" "}
                {pluralHr(listing.workerCount, "stručnjak", "stručnjaka", "stručnjaka")}
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
