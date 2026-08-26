import Scheduler from "~/components/scheduler";
import { getAllAppointments } from "~/lib/getAllAppointments";
import { getAllServices } from "~/lib/getAllServices";
import { getAllWorkers } from "~/lib/getAllWorkers";
import { prisma } from "~/lib/prisma";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  appointmentReadWhere,
  visibleWorkerWhere,
} from "~/lib/authorization/scopes";
import { getDashboardPageContext } from "~/lib/location/context";

export default async function CalendarPage() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const locationId = context.activeLocation?.id;
  const workerWhere = visibleWorkerWhere(context);
  const [appointments, workers, services, settings] = await Promise.all([
    getAllAppointments(appointmentReadWhere(context)),
    getAllWorkers(workerWhere),
    prisma.worker
      .findMany({ where: workerWhere, select: { id: true } })
      .then((visibleWorkers) =>
        getAllServices(
          businessId,
          locationId,
          visibleWorkers.map((worker) => worker.id),
        ),
      ),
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
      services={services}
      workers={workers}
      slotIntervalMinutes={settings?.slotIntervalMinutes ?? 15}
      timezone={context.activeLocation?.timezone ?? "Europe/Zagreb"}
      locationId={locationId ?? null}
      canManageAppointments={canManageAppointments}
    />
  );
}

export const dynamic = "force-dynamic";
