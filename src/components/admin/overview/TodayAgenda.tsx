import { Badge } from "~/components/ui/badge";
import {
  APPOINTMENT_STATUS_LABELS,
  dayMonthLabel,
  moneyLabel,
  timeLabel,
} from "~/lib/dashboard/labels";
import type { DashboardOverview, OverviewVisit } from "~/lib/dashboard/types";
import { cn } from "~/lib/utils";
import { EmptyPanel, SectionCard } from "./SectionCard";

/**
 * What is left of the day, in order. Once today is done the same panel rolls
 * forward to the next booked days: the question then is "what is next?".
 */
export function TodayAgenda({ overview }: { overview: DashboardOverview }) {
  const { agenda, agendaIsToday } = overview;

  return (
    <SectionCard
      title={agendaIsToday ? "Ostatak dana" : "Sljedeći termini"}
      link={{ label: "Kalendar", href: `${overview.base}/termini/kalendar` }}
      flush
    >
      {agenda.length === 0 ? (
        <EmptyPanel
          title="Nema više zakazanih termina"
          hint="Kad stigne nova rezervacija, pojavit će se ovdje."
        />
      ) : (
        <ol className="divide-y">
          {agenda.map((visit) => (
            <AgendaRow
              key={visit.id}
              visit={visit}
              overview={overview}
              showDate={!agendaIsToday}
            />
          ))}
        </ol>
      )}
    </SectionCard>
  );
}

function AgendaRow({
  visit,
  overview,
  showDate,
}: {
  visit: OverviewVisit;
  overview: DashboardOverview;
  showDate: boolean;
}) {
  const start = new Date(visit.startTime);
  const inProgress = visit.startTime <= overview.now;

  return (
    <li
      className={cn(
        "flex items-center gap-4 px-5 py-3",
        inProgress && "bg-muted/40",
      )}
    >
      <div className="w-16 shrink-0">
        <p className="text-sm font-semibold tabular-nums">
          {timeLabel(start, overview.timezone)}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {showDate
            ? dayMonthLabel(start, overview.timezone)
            : timeLabel(visit.endTime, overview.timezone)}
        </p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{visit.clientName}</span>
          {inProgress ? (
            <Badge variant="info">U tijeku</Badge>
          ) : (
            visit.status === "PENDING" && (
              <Badge variant="warn">
                {APPOINTMENT_STATUS_LABELS[visit.status]}
              </Badge>
            )
          )}
          {visit.isNewClient && (
            <Badge variant="neutral">Nova klijentica</Badge>
          )}
        </p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {visit.serviceNames.join(" + ")}
          {overview.isAllLocations && ` · ${visit.locationName}`}
        </p>
      </div>
      <p className="hidden w-32 shrink-0 items-center gap-1.5 text-sm text-muted-foreground sm:flex">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full bg-muted-foreground"
          style={
            visit.workerColor
              ? { backgroundColor: visit.workerColor }
              : undefined
          }
        />
        <span className="truncate">{visit.workerNames.join(", ")}</span>
      </p>
      <p className="w-14 shrink-0 text-right text-sm font-medium tabular-nums">
        {visit.price > 0 ? moneyLabel(visit.price, overview.currency) : "—"}
      </p>
    </li>
  );
}
