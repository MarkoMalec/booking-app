import Scheduler from "~/components/scheduler";
import { getAllAppointments } from "~/lib/getAllAppointments";
import { getAllServices } from "~/lib/getAllServices";
import { getSchedulerWorkers } from "~/lib/getAllWorkers";
import { prisma } from "~/lib/prisma";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  appointmentReadWhere,
  visibleWorkerWhere,
} from "~/lib/authorization/scopes";
import { getDashboardPageContext } from "~/lib/location/context";
import { formatInTimeZone } from "date-fns-tz";
import {
  initialCalendarRange,
  parseCalendarRange,
} from "~/lib/scheduling/calendarRange";

export default async function CalendarPage() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const locationId = context.activeLocation?.id;
  const workerWhere = visibleWorkerWhere(context);
  const timezone =
    context.activeLocation?.timezone ?? context.business.timezone;
  const initialRange = initialCalendarRange(
    formatInTimeZone(new Date(), timezone, "yyyy-MM-dd"),
  );
  const appointmentRange = parseCalendarRange(
    initialRange.from,
    initialRange.to,
    timezone,
  )!;
  const [appointments, workers, services, settings] = await Promise.all([
    getAllAppointments({
      ...appointmentReadWhere(context),
      startTime: appointmentRange.startTime,
    }),
    getSchedulerWorkers(workerWhere),
    getAllServices(businessId, locationId, undefined, workerWhere),
    locationId
      ? prisma.locationSettings.findUnique({
          where: { locationId },
          select: { slotIntervalMinutes: true },
        })
      : prisma.businessSettings.findUnique({
          where: { businessId },
          select: { slotIntervalMinutes: true },
        }),
  ]);
  const permissionResource = {
    businessId,
    locationId,
    workerId: context.actor.workerId,
  };
  const canManageAppointments =
    !!locationId &&
    (hasPermission(
      context.actor,
      PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
      permissionResource,
    ) ||
      hasPermission(
        context.actor,
        PERMISSIONS.APPOINTMENTS_MANAGE_OWN,
        permissionResource,
      ));

  return (
    <Scheduler
      appointments={appointments}
      initialRange={initialRange}
      services={services}
      workers={workers}
      slotIntervalMinutes={settings?.slotIntervalMinutes ?? 15}
      timezone={timezone}
      locationId={locationId ?? null}
      canManageAppointments={canManageAppointments}
    />
  );
}

export const dynamic = "force-dynamic";
