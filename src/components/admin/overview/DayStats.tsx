import { StatTile } from "~/components/admin/page/StatTile";
import { Badge } from "~/components/ui/badge";
import { Progress } from "~/components/ui/progress";
import { durationLabel, moneyLabel } from "~/lib/dashboard/labels";
import { percentChange } from "~/lib/dashboard/trends";
import type { DashboardOverview } from "~/lib/dashboard/types";

/**
 * The four numbers worth reading before the first client walks in.
 *
 * Occupancy is only a percentage inside one location: shifts and opening
 * hours are per location, so a business-wide share would have no roster to
 * divide by.
 */
export function DayStats({ overview }: { overview: DashboardOverview }) {
  const { today, team } = overview;
  const revenueTrend = percentChange(today.revenue, today.lastWeekRevenue);
  const absent = team.filter((member) => member.absenceLabel);

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        label="Termini danas"
        value={today.visits}
        hint={
          today.lastWeekVisits || today.visits ? (
            <Trend value={today.visits - today.lastWeekVisits} />
          ) : (
            "U kalendaru danas nema rezervacija"
          )
        }
      />
      <StatTile
        label="Očekivani promet"
        value={moneyLabel(today.revenue, overview.currency)}
        hint={
          revenueTrend === null ? (
            "Zbroj cijena današnjih termina"
          ) : (
            <Trend value={revenueTrend} suffix=" %" />
          )
        }
      />
      {today.occupancy === null ? (
        <StatTile
          label="Zauzeto vrijeme"
          value={durationLabel(today.bookedMinutes)}
          hint={
            overview.isAllLocations
              ? "Postotak se vidi unutar jedne lokacije"
              : "Postavite smjene da vidite postotak zauzeća"
          }
        />
      ) : (
        <StatTile label="Zauzeće" value={`${today.occupancy} %`}>
          <Progress
            value={Math.min(100, today.occupancy)}
            aria-label="Zauzeće danas"
            className="h-1.5 bg-muted"
          />
        </StatTile>
      )}
      <StatTile
        label="Tim danas"
        value={
          <>
            {team.length - absent.length}{" "}
            <span className="text-base font-medium text-muted-foreground">
              od {team.length}
            </span>
          </>
        }
        hint={
          absent.length
            ? absent
                .map((member) => `${member.name}: ${member.absenceLabel}`)
                .join(" · ")
            : team.length
              ? "Svi su na poslu"
              : "Danas nitko nije na rasporedu"
        }
      />
    </div>
  );
}

/** "+2 u odnosu na prošli tjedan", toned by direction. */
function Trend({ value, suffix = "" }: { value: number; suffix?: string }) {
  return (
    <>
      <Badge
        variant={value > 0 ? "ok" : value < 0 ? "warn" : "neutral"}
        className="mr-1 px-1.5 py-0"
      >
        {value > 0 ? "+" : ""}
        {value}
        {suffix}
      </Badge>
      u odnosu na prošli tjedan
    </>
  );
}
