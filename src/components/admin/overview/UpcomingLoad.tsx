import { BarChart3 } from "lucide-react";
import { cn } from "~/lib/utils";
import { appointmentsLabel, plural } from "~/lib/dashboard/labels";
import type { DashboardOverview, OverviewLoadDay } from "~/lib/dashboard/types";
import { SectionCard } from "./SectionCard";

/**
 * The next two weeks as one shape.
 *
 * Counting bookings rather than segments keeps the bars comparable: a client
 * who books three services is one arrival, not three.
 */
export function UpcomingLoad({ overview }: { overview: DashboardOverview }) {
  const { load } = overview;
  const total = load.reduce((sum, day) => sum + day.visits, 0);
  const peak = Math.max(...load.map((day) => day.visits), 1);
  const busiest = load.reduce((best, day) =>
    day.visits > best.visits ? day : best,
  );
  const emptyDays = load.filter((day) => day.visits === 0).length;

  return (
    <SectionCard
      title="Sljedeća dva tjedna"
      description={`${appointmentsLabel(total)} u rasporedu${
        busiest.visits > 0 ? ` · najviše ${busiest.dayLabel} (${busiest.visits})` : ""
      }`}
      icon={BarChart3}
      action={{ label: "Kalendar", href: `${overview.base}/termini/kalendar` }}
      contentClassName="pt-0"
    >
      <div className="flex h-40 items-end gap-1 sm:gap-1.5">
        {load.map((day) => (
          <Bar key={day.date} day={day} peak={peak} />
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {emptyDays === 0
          ? "Nijedan dan nije prazan — raspored je popunjen kroz cijelo razdoblje."
          : `${emptyDays} ${plural(emptyDays, "dan još nema", "dana još nemaju", "dana još nema")} nijednu rezervaciju.`}
      </p>
    </SectionCard>
  );
}

function Bar({ day, peak }: { day: OverviewLoadDay; peak: number }) {
  const height = day.visits === 0 ? 3 : Math.max(8, (day.visits / peak) * 100);

  return (
    <div className="group flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <span
        className={cn(
          "text-[10px] font-medium tabular-nums transition-opacity",
          day.visits ? "text-muted-foreground" : "text-transparent",
        )}
      >
        {day.visits}
      </span>
      <div className="flex w-full flex-1 items-end">
        <div
          className={cn(
            "w-full rounded-t-md transition-all",
            day.isToday
              ? "bg-primary"
              : day.visits === 0
                ? "bg-muted"
                : day.isWeekend
                  ? "bg-[hsl(var(--chart-3))]"
                  : "bg-primary/45 group-hover:bg-primary/70",
          )}
          style={{ height: `${height}%` }}
          title={`${day.dayLabel}: ${appointmentsLabel(day.visits)}`}
        />
      </div>
      <span
        className={cn(
          "text-[10px] leading-none",
          day.isToday
            ? "font-semibold text-primary"
            : "text-muted-foreground",
        )}
      >
        {day.isToday ? "danas" : day.weekday}
      </span>
    </div>
  );
}
