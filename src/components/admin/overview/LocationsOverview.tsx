import Link from "next/link";
import { ArrowRight, Hourglass, MapPinned } from "lucide-react";
import { moneyLabel } from "~/lib/dashboard/labels";
import type { DashboardOverview } from "~/lib/dashboard/types";
import { SectionCard } from "./SectionCard";

/**
 * The owner's cross-location view: today, per location, in one glance.
 *
 * Only rendered when no single location is selected -- with a location active
 * every other card on the page already answers this for that one.
 */
export function LocationsOverview({ overview }: { overview: DashboardOverview }) {
  const peak = Math.max(...overview.locations.map((row) => row.visits), 1);

  return (
    <SectionCard
      title="Po lokacijama"
      description="Današnji raspored svake lokacije. Kliknite za prelazak na nju."
      icon={MapPinned}
      contentClassName="pt-0"
    >
      <ul className="divide-y">
        {overview.locations.map((row) => (
          <li key={row.id}>
            <Link
              href={row.href}
              className="group flex items-center gap-4 py-3 transition-colors first:pt-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-medium group-hover:text-primary">
                    {row.name}
                  </p>
                  {row.waitlistOpen > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[hsl(var(--chart-1)/0.14)] px-2 py-0.5 text-[11px] font-medium text-[hsl(var(--chart-1))]">
                      <Hourglass className="size-3" />
                      {row.waitlistOpen}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary/60"
                    style={{ width: `${Math.max(2, (row.visits / peak) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {row.visits} termina · {row.remaining} preostalo ·{" "}
                  {moneyLabel(row.revenue, overview.currency)}
                </p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
