import { formatInTimeZone } from "date-fns-tz";
import { notFound } from "next/navigation";
import { ShiftSchedulerPlanner } from "~/components/admin/shifts/ShiftSchedulerPlanner";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { getShiftPlannerData, plannerWeekRange } from "~/lib/scheduling/planner";

export default async function ShiftPlannerPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (
    !location ||
    !hasPermission(context.actor, PERMISSIONS.SCHEDULES_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    })
  ) {
    notFound();
  }
  const today = formatInTimeZone(new Date(), location.timezone, "yyyy-MM-dd");
  const week = plannerWeekRange(today);
  // One week back, matching what the planner loads on navigation.
  const initialData = await getShiftPlannerData({
    businessId: context.business.id,
    locationId: location.id,
    from: new Date(Date.parse(`${week.from}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10),
    to: week.to,
  });

  return (
    <ShiftSchedulerPlanner locationName={location.name} today={today} initialData={initialData} />
  );
}
