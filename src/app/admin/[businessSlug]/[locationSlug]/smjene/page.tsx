import { formatInTimeZone } from "date-fns-tz";
import { notFound } from "next/navigation";
import { ShiftPlanner } from "~/components/admin/shifts/ShiftPlanner";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import {
  getShiftPlannerData,
  plannerWeekRange,
} from "~/lib/scheduling/planner";

export default async function ShiftPlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ workerId?: string }>;
}) {
  const [params, context] = await Promise.all([
    searchParams,
    getDashboardPageContext(),
  ]);
  const requestedWorkerId = Number(params.workerId);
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
  const initialRange = plannerWeekRange(today);
  const initialData = await getShiftPlannerData({
    businessId: context.business.id,
    locationId: location.id,
    ...initialRange,
  });

  return (
    <ShiftPlanner
      locationName={location.name}
      today={today}
      canManage
      initialData={initialData}
      initialWorkerId={
        Number.isInteger(requestedWorkerId) && requestedWorkerId > 0
          ? requestedWorkerId
          : undefined
      }
    />
  );
}
