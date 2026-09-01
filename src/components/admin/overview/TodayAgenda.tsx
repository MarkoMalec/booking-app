import { CalendarClock, PartyPopper, Phone } from "lucide-react";
import { cn } from "~/lib/utils";
import {
  APPOINTMENT_STATUS_LABELS,
  countdownLabel,
  dayMonthLabel,
  moneyLabel,
  timeLabel,
} from "~/lib/dashboard/labels";
import type { DashboardOverview, OverviewVisit } from "~/lib/dashboard/types";
import { EmptyPanel, SectionCard } from "./SectionCard";

/**
 * What is left of the day, in order.
 *
 * Once today is done the same panel rolls forward to the next booked days --
 * an empty list at 18:00 is correct but useless, and the question then is
 * "what does tomorrow look like?".
 */

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-[hsl(var(--chart-1)/0.14)] text-[hsl(var(--chart-1))]",
  CONFIRMED: "bg-primary/10 text-primary",
  CHECKED_IN: "bg-[hsl(var(--chart-2)/0.16)] text-[hsl(var(--chart-2))]",
  IN_PROGRESS: "bg-[hsl(var(--chart-2)/0.16)] text-[hsl(var(--chart-2))]",
  COMPLETED: "bg-muted text-muted-foreground",
};

export function TodayAgenda({ overview }: { overview: DashboardOverview }) {
  const { agenda, agendaIsToday } = overview;

  return (
    <SectionCard
      title={agendaIsToday ? "Ostatak dana" : "Sljedeći termini"}
      description={
        agendaIsToday
          ? overview.isPersonalView
            ? "Tvoji termini koji su još pred tobom."
            : "Termini koji su još pred vama, redom."
          : "Danas je odrađeno — ovo je ono što slijedi."
      }
      icon={CalendarClock}
      action={{ label: "Kalendar", href: `${overview.base}/termini/kalendar` }}
      contentClassName="pt-0"
    >
      {agenda.length === 0 ? (
        <EmptyPanel
          icon={PartyPopper}
          title="Nema više zakazanih termina"
          hint="Kad stigne nova rezervacija, pojavit će se ovdje."
        />
      ) : (
        <ol className="space-y-1">
          {agenda.map((visit, index) => (
            <AgendaRow
              key={visit.id}
              visit={visit}
              overview={overview}
              highlighted={index === 0}
              showDate={!agendaIsToday}
            />
          ))}
        </ol>
      )}
      {agenda.length > 0 && !agendaIsToday && (
        <p className="mt-3 text-xs text-muted-foreground">
          Najbliži termini u sljedeća dva tjedna.
        </p>
      )}
    </SectionCard>
  );
}

function AgendaRow({
  visit,
  overview,
  highlighted,
  showDate,
}: {
  visit: OverviewVisit;
  overview: DashboardOverview;
  highlighted: boolean;
  showDate: boolean;
}) {
  const start = new Date(visit.startTime);
  const inProgress = visit.startTime <= overview.now;

  return (
    <li
      className={cn(
        "flex gap-3 rounded-xl px-3 py-3 transition-colors sm:gap-4",
        highlighted
          ? "bg-primary/5 ring-1 ring-primary/15"
          : "hover:bg-muted/50",
      )}
    >
      <div className="w-14 shrink-0 text-right sm:w-16">
        <p className="text-sm font-semibold tabular-nums">
          {timeLabel(start, overview.timezone)}
        </p>
        <p className="text-[11px] tabular-nums text-muted-foreground">
          {showDate
            ? dayMonthLabel(start, overview.timezone)
            : `do ${timeLabel(visit.endTime, overview.timezone)}`}
        </p>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate font-medium">{visit.clientName}</p>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              STATUS_STYLES[visit.status] ?? "bg-muted text-muted-foreground",
            )}
          >
            {APPOINTMENT_STATUS_LABELS[visit.status] ?? visit.status}
          </span>
          {/* The countdown answers "when", so it has nothing to add once the
              visit has started — the status pill beside it already says
              "U tijeku". */}
          {highlighted && !inProgress && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
              {countdownLabel(start, new Date(overview.now))}
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {visit.serviceNames.join(" + ")} · {visit.workerNames.join(", ")}
          {overview.isAllLocations && ` · ${visit.locationName}`}
        </p>
        {highlighted && visit.phone && (
          <a
            href={`tel:${visit.phone}`}
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <Phone className="size-3" />
            {visit.phone}
          </a>
        )}
      </div>

      {visit.price > 0 && (
        <p className="shrink-0 text-sm font-medium tabular-nums">
          {moneyLabel(visit.price, overview.currency)}
        </p>
      )}
    </li>
  );
}
