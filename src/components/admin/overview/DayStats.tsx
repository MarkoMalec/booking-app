import Link from "next/link";
import {
  CalendarCheck2,
  CalendarDays,
  Gauge,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Card, CardContent } from "~/components/ui/card";
import { cn } from "~/lib/utils";
import {
  countdownLabel,
  durationLabel,
  moneyLabel,
  plural,
  timeLabel,
} from "~/lib/dashboard/labels";
import { percentChange } from "~/lib/dashboard/trends";
import type {
  DashboardOverview,
  OverviewTrendPoint,
} from "~/lib/dashboard/types";
import { Sparkline, type SparklinePoint } from "./Sparkline";

/**
 * The four numbers worth reading before the first client walks in.
 *
 * Occupancy is only shown inside a single location: shifts and opening hours
 * are per location, so a business-wide percentage would compare booked time
 * against a roster that does not exist.
 *
 * Two of the tiles carry a week of history under the headline. It is drawn at
 * the height of the badge beside it so the tiles stay the same size they were:
 * the number is still the tile, the line only says which way it has been going.
 */
export function DayStats({ overview }: { overview: DashboardOverview }) {
  const { today, agenda, trend } = overview;
  const next = agenda[0] ?? null;
  const visitTrend = today.visits - today.lastWeekVisits;
  const revenueTrend = percentChange(today.revenue, today.lastWeekRevenue);
  const lost = today.cancelled + today.noShow;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        icon={CalendarDays}
        label="Termini danas"
        value={String(today.visits)}
        hint={
          today.visits
            ? `${today.remaining} preostalo · ${today.completed} odrađeno`
            : "U kalendaru danas nema rezervacija"
        }
        href={`${overview.base}/termini/kalendar`}
      >
        {(today.lastWeekVisits > 0 || today.visits > 0) && (
          <div className="flex items-center gap-2">
            <Sparkline
              className="flex-1"
              points={pointsOf(trend, "visits")}
              label={`Termini kroz sedam dana: ${captionsOf(trend, "visits")}`}
            />
            <TrendBadge
              value={visitTrend}
              label={`${visitTrend > 0 ? "+" : ""}${visitTrend} vs. prošli tjedan`}
            />
          </div>
        )}
      </StatTile>

      <StatTile
        icon={Wallet}
        label="Očekivani promet"
        value={moneyLabel(today.revenue, overview.currency)}
        hint={
          overview.isPersonalView
            ? "Iz tvojih današnjih termina"
            : lost
              ? `Ne uključuje ${lost} ${plural(lost, "otkazan termin", "otkazana termina", "otkazanih termina")}`
              : "Zbroj cijena današnjih termina"
        }
      >
        {(today.lastWeekRevenue > 0 || today.revenue > 0) && (
          <div className="flex items-center gap-2">
            <Sparkline
              className="flex-1"
              points={pointsOf(trend, "revenue")}
              label={`Promet kroz sedam dana: ${captionsOf(trend, "revenue")}`}
            />
            {revenueTrend !== null && (
              <TrendBadge
                value={revenueTrend}
                label={`${revenueTrend > 0 ? "+" : ""}${revenueTrend}% vs. prošli tjedan`}
              />
            )}
          </div>
        )}
      </StatTile>

      {today.occupancy === null ? (
        <StatTile
          icon={Gauge}
          label="Zauzeto vrijeme"
          value={durationLabel(today.bookedMinutes)}
          hint={
            overview.isAllLocations
              ? "Zauzeće u postotku vidi se unutar jedne lokacije"
              : "Postavite smjene da vidite postotak zauzeća"
          }
          href={
            overview.can.viewSchedules ? `${overview.base}/smjene` : undefined
          }
        />
      ) : (
        <StatTile
          icon={Gauge}
          label="Zauzeće danas"
          value={`${today.occupancy}%`}
          hint={`${durationLabel(today.bookedMinutes)} od ${durationLabel(today.rosteredMinutes ?? 0)} u smjeni`}
          href={
            overview.can.viewSchedules ? `${overview.base}/smjene` : undefined
          }
        >
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${Math.min(100, Math.max(2, today.occupancy))}%`,
              }}
            />
          </div>
          {today.occupancyLastWeek !== null && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Prosjek prošlih 7 dana: {today.occupancyLastWeek}%
            </p>
          )}
        </StatTile>
      )}

      <StatTile
        icon={CalendarCheck2}
        label={
          overview.agendaIsToday ? "Sljedeći termin" : "Sljedeći radni dan"
        }
        value={next ? timeLabel(next.startTime, overview.timezone) : "—"}
        hint={
          next
            ? `${next.clientName} · ${countdownLabel(new Date(next.startTime), new Date(overview.now))}`
            : "Nema više zakazanih termina"
        }
        href={`${overview.base}/termini/kalendar`}
      />
    </div>
  );
}

function pointsOf(
  trend: OverviewTrendPoint[],
  metric: "visits" | "revenue",
): SparklinePoint[] {
  return trend.map((point) => ({
    date: point.date,
    value: point[metric],
    caption: metric === "visits" ? point.visitsCaption : point.revenueCaption,
  }));
}

function captionsOf(trend: OverviewTrendPoint[], metric: "visits" | "revenue") {
  return pointsOf(trend, metric)
    .map((point) => point.caption)
    .join("; ");
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  href,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
  href?: string;
  children?: React.ReactNode;
}) {
  const body = (
    <Card
      className={cn(
        "h-full transition",
        href && "hover:border-primary/40 hover:shadow-md",
      )}
    >
      <CardContent className="flex h-full flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
            {label}
          </span>
          <span className="rounded-lg bg-primary/10 p-1.5 text-primary">
            <Icon className="size-4" />
          </span>
        </div>
        <p className="mt-3 truncate text-3xl font-semibold tracking-tight">
          {value}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        {children && <div className="mt-auto pt-3">{children}</div>}
      </CardContent>
    </Card>
  );

  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

function TrendBadge({ value, label }: { value: number; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        value > 0 && "bg-primary/10 text-primary",
        value < 0 && "bg-destructive/10 text-destructive",
        value === 0 && "bg-muted text-muted-foreground",
      )}
    >
      {value < 0 ? (
        <TrendingDown className="size-3" />
      ) : (
        <TrendingUp className="size-3" />
      )}
      {label}
    </span>
  );
}
