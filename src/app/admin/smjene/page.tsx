import { formatInTimeZone } from "date-fns-tz";
import { notFound } from "next/navigation";
import { ShiftPlanner } from "~/components/admin/shifts/ShiftPlanner";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";

export default async function ShiftPlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ workerId?: string }>;
}) {
  const requestedWorkerId = Number((await searchParams).workerId);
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
  return (
    <ShiftPlanner
      locationName={location.name}
      today={formatInTimeZone(new Date(), location.timezone, "yyyy-MM-dd")}
      canManage
      initialWorkerId={
        Number.isInteger(requestedWorkerId) && requestedWorkerId > 0
          ? requestedWorkerId
          : undefined
      }
    />
  );
}
