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
import type { DashboardOverview } from "~/lib/dashboard/types";

/**
 * The four numbers worth reading before the first client walks in.
 *
 * Occupancy is only shown inside a single location: shifts and opening hours
 * are per location, so a business-wide percentage would compare booked time
 * against a roster that does not exist.
 */
export function DayStats({ overview }: { overview: DashboardOverview }) {
  const { today, agenda } = overview;
  const next = agenda[0] ?? null;
  const trend = today.visits - today.lastWeekVisits;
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
        trend={
          today.lastWeekVisits || today.visits
            ? {
                value: trend,
                label: `${trend > 0 ? "+" : ""}${trend} vs. prošli tjedan`,
              }
            : undefined
        }
      />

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
      />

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
          progress={today.occupancy}
        />
      )}

      <StatTile
        icon={CalendarCheck2}
        label={overview.agendaIsToday ? "Sljedeći termin" : "Sljedeći radni dan"}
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

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  href,
  progress,
  trend,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
  href?: string;
  progress?: number;
  trend?: { value: number; label: string };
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
        {progress !== undefined && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${Math.min(100, Math.max(2, progress))}%` }}
            />
          </div>
        )}
        {trend && (
          <span
            className={cn(
              "mt-3 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
              trend.value > 0 && "bg-primary/10 text-primary",
              trend.value < 0 && "bg-destructive/10 text-destructive",
              trend.value === 0 && "bg-muted text-muted-foreground",
            )}
          >
            {trend.value < 0 ? (
              <TrendingDown className="size-3" />
            ) : (
              <TrendingUp className="size-3" />
            )}
            {trend.label}
          </span>
        )}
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
