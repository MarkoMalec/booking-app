import Link from "next/link";
import { PageContainer } from "~/components/admin/page/PageContainer";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { AutomationSummary } from "~/components/admin/overview/AutomationSummary";
import { DayStats } from "~/components/admin/overview/DayStats";
import { LocationsOverview } from "~/components/admin/overview/LocationsOverview";
import { NeedsAttention } from "~/components/admin/overview/NeedsAttention";
import { TeamToday } from "~/components/admin/overview/TeamToday";
import { TodayAgenda } from "~/components/admin/overview/TodayAgenda";
import { UpcomingLoad } from "~/components/admin/overview/UpcomingLoad";
import { Button } from "~/components/ui/button";
import { appointmentsLabel, longDateLabel } from "~/lib/dashboard/labels";
import { getDashboardOverview } from "~/lib/dashboard/overview";
import type { DashboardOverview } from "~/lib/dashboard/types";
import { getDashboardPageContext } from "~/lib/location/context";

/**
 * The first screen of the working day: what needs a decision, four numbers,
 * then the rest of the day beside the next two weeks and the team.
 */
export default async function Dashboard() {
  const context = await getDashboardPageContext();
  const overview = await getDashboardOverview(context);
  const date = longDateLabel(new Date(overview.now), overview.timezone);

  return (
    <PageContainer>
      <PageHeader
        destination="overview"
        description={`${date.charAt(0).toUpperCase()}${date.slice(1)}. ${daySummary(overview)}`}
        actions={
          <Button asChild>
            <Link href={`${overview.base}/termini/kalendar`}>
              Otvori kalendar
            </Link>
          </Button>
        }
      />
      <NeedsAttention items={overview.attention} />
      <DayStats overview={overview} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        {/* Across locations, the per-location rows replace one location's agenda. */}
        {overview.isAllLocations && overview.locations.length > 1 ? (
          <LocationsOverview overview={overview} />
        ) : (
          <TodayAgenda overview={overview} />
        )}
        <div className="space-y-6">
          <UpcomingLoad overview={overview} />
          {overview.team.length > 0 && <TeamToday overview={overview} />}
        </div>
      </div>

      {overview.can.viewAllAppointments && (
        <AutomationSummary
          automation={overview.automation}
          canViewWaitlist={overview.can.viewWaitlist}
        />
      )}
    </PageContainer>
  );
}

/** One sentence that makes the rest of the page optional if you are in a hurry. */
function daySummary({ today, isPersonalView }: DashboardOverview) {
  const you = isPersonalView ? "te" : "vas";
  if (today.isClosed && !today.visits) {
    return today.tomorrowVisits
      ? `Lokacija danas ne radi, a sutra ${you} čeka ${appointmentsLabel(today.tomorrowVisits)}.`
      : "Lokacija danas ne radi i u kalendaru nema termina.";
  }
  if (!today.visits) {
    return today.tomorrowVisits
      ? `Danas nema rezerviranih termina, ali sutra ih je ${today.tomorrowVisits}.`
      : "Danas i sutra nema rezerviranih termina.";
  }
  if (!today.remaining) {
    return `Svi današnji termini (${today.visits}) su odrađeni.`;
  }
  return `Danas je u rasporedu ${appointmentsLabel(today.visits)}, a ${today.remaining} ${today.remaining === 1 ? "je još" : "ih je još"} pred ${isPersonalView ? "tobom" : "vama"}.`;
}

export const dynamic = "force-dynamic";
