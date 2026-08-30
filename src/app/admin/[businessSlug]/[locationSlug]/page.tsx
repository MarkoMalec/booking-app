import { AutomationSummary } from "~/components/admin/overview/AutomationSummary";
import { DayStats } from "~/components/admin/overview/DayStats";
import { LocationsOverview } from "~/components/admin/overview/LocationsOverview";
import { NeedsAttention } from "~/components/admin/overview/NeedsAttention";
import { OverviewHeader } from "~/components/admin/overview/OverviewHeader";
import { QuickLinks } from "~/components/admin/overview/QuickLinks";
import { TeamToday } from "~/components/admin/overview/TeamToday";
import { TodayAgenda } from "~/components/admin/overview/TodayAgenda";
import { UpcomingLoad } from "~/components/admin/overview/UpcomingLoad";
import { firstName } from "~/lib/dashboard/labels";
import { getDashboardOverview } from "~/lib/dashboard/overview";
import { getDashboardPageContext } from "~/lib/location/context";
import { auth } from "~/server/auth";

/**
 * The first screen of the working day.
 *
 * The left column is the day itself -- what is still ahead and how the next
 * two weeks look. The right column is everything the reader may need to act
 * on: open decisions, what the automation already handled, who is in.
 */
export default async function Dashboard() {
  const context = await getDashboardPageContext();
  const [session, overview] = await Promise.all([
    auth(),
    getDashboardOverview(context),
  ]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-12">
      <OverviewHeader
        name={firstName(session?.user?.name)}
        overview={overview}
      />
      <DayStats overview={overview} />

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <TodayAgenda overview={overview} />
          {overview.locations.length > 1 && (
            <LocationsOverview overview={overview} />
          )}
          <UpcomingLoad overview={overview} />
        </div>
        <div className="space-y-5">
          <NeedsAttention items={overview.attention} />
          {overview.can.viewAllAppointments && (
            <AutomationSummary
              automation={overview.automation}
              canViewWaitlist={overview.can.viewWaitlist}
            />
          )}
          {overview.team.length > 0 && <TeamToday overview={overview} />}
          <QuickLinks overview={overview} />
        </div>
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
