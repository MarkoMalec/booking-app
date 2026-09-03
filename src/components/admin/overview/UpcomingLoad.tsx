import { BarChart3 } from "lucide-react";
import {
  appointmentsLabel,
  durationLabel,
  plural,
} from "~/lib/dashboard/labels";
import {
  averageOccupancy,
  NEARLY_FULL_OCCUPANCY,
} from "~/lib/dashboard/trends";
import type { DashboardOverview, OverviewLoadDay } from "~/lib/dashboard/types";
import { OccupancyChart } from "./OccupancyChart";
import { SectionCard } from "./SectionCard";

/**
 * The next two weeks as one shape: how full the salon already is, day by day.
 *
 * The chart answers where there is still room; the two lines of text answer it
 * again in words, because the reader who is scanning the page at 8:55 should
 * not have to hover anything.
 */
export function UpcomingLoad({ overview }: { overview: DashboardOverview }) {
  const { load } = overview;
  const average = overview.loadHasCapacity ? averageOccupancy(load) : null;
  const total = load.reduce((sum, day) => sum + day.visits, 0);

  return (
    <SectionCard
      title="Sljedeća dva tjedna"
      description={
        average === null
          ? countSummary(load, total)
          : `Prosječna popunjenost ${average}% · ${appointmentsLabel(total)} u rasporedu`
      }
      icon={BarChart3}
      action={{ label: "Kalendar", href: `${overview.base}/termini/kalendar` }}
      contentClassName="pt-0"
    >
      <OccupancyChart days={load} hasCapacity={average !== null} />
      <p className="mt-3 text-xs text-muted-foreground">
        {average === null ? emptyDaysNote(load) : capacityNote(load)}
      </p>
    </SectionCard>
  );
}

function countSummary(load: OverviewLoadDay[], total: number) {
  const busiest = load.reduce((best, day) =>
    day.visits > best.visits ? day : best,
  );
  return `${appointmentsLabel(total)} u rasporedu${
    busiest.visits > 0
      ? ` · najviše ${busiest.dayLabel} (${busiest.visits})`
      : ""
  }`;
}

function emptyDaysNote(load: OverviewLoadDay[]) {
  const empty = load.filter((day) => day.visits === 0).length;
  return empty === 0
    ? "Nijedan dan nije prazan — raspored je popunjen kroz cijelo razdoblje."
    : `${empty} ${plural(empty, "dan još nema", "dana još nemaju", "dana još nema")} nijednu rezervaciju.`;
}

function freeMinutes(day: OverviewLoadDay) {
  return Math.max(0, day.availableMinutes - day.bookedMinutes);
}

/** Where the room is, and how many days no longer have any. */
function capacityNote(load: OverviewLoadDay[]) {
  const open = load.filter((day) => day.occupancy !== null);
  const full = open.filter(
    (day) => (day.occupancy ?? 0) >= NEARLY_FULL_OCCUPANCY,
  ).length;
  const freest = open.reduce((best, day) =>
    freeMinutes(day) > freeMinutes(best) ? day : best,
  );

  const fullNote = full
    ? `${full} ${plural(full, "dan je gotovo popunjen", "dana su gotovo popunjena", "dana je gotovo popunjeno")}`
    : null;

  if (freeMinutes(freest) === 0) {
    return "Sve smjene u razdoblju su popunjene — novi termin traži novu smjenu.";
  }

  return [
    `Najviše slobodnog vremena: ${freest.weekday} ${freest.dayLabel} (${durationLabel(freeMinutes(freest))})`,
    fullNote,
  ]
    .filter(Boolean)
    .join(" · ");
}
