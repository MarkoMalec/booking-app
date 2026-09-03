import { APPOINTMENT_STATUS_LABELS } from "~/lib/dashboard/labels";
import { resolveAppointmentStatus } from "~/lib/scheduling/appointmentStatus";
import { AppointmentStatus } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { SchedulerPreviewClient } from "~/components/admin/SchedulerPreviewClient";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  appointmentReadWhere,
  visibleWorkerWhere,
} from "~/lib/authorization/scopes";
import { getAllAppointments } from "~/lib/getAllAppointments";
import { getAllServices } from "~/lib/getAllServices";
import { getSchedulerWorkers } from "~/lib/getAllWorkers";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { appointmentRealtimeTopics } from "~/lib/realtime/appointments";
import { getSchedulerAvailability } from "~/lib/scheduling/schedulerAvailability";

const FALLBACK_COLORS = [
  "#1668a8",
  "#18766c",
  "#7446a1",
  "#ae5e12",
  "#a33a3f",
  "#2d6b45",
];

/** One flat colour for every retired service, so the board reads them as a set. */
const ARCHIVED_SERVICE_COLOR = "#000";

const SERVICE_COLORS = [
  "#2563eb",
  "#7c3aed",
  "#0f766e",
  "#b45309",
  "#be123c",
  "#4d7c0f",
];

export default async function SchedulerPreviewPage() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const locationId = context.activeLocation?.id;
  const timeZone =
    context.activeLocation?.timezone ?? context.business.timezone;
  const date = formatInTimeZone(new Date(), timeZone, "yyyy-MM-dd");
  const nextDateValue = new Date(`${date}T00:00:00.000Z`);
  nextDateValue.setUTCDate(nextDateValue.getUTCDate() + 1);
  const nextDate = nextDateValue.toISOString().slice(0, 10);
  const dayStart = fromZonedTime(`${date}T00:00:00`, timeZone);
  // date-fns-tz normalizes `T24:00` back to 00:00 on the same date. Use the
  // next calendar date explicitly so end-of-day availability is not collapsed.
  const dayEnd = fromZonedTime(`${nextDate}T00:00:00`, timeZone);
  const workerWhere = visibleWorkerWhere(context);

  const [workers, appointments, settings, serviceRows, archivedServiceRows] =
    await Promise.all([
      getSchedulerWorkers(workerWhere),
      getAllAppointments({
        AND: [
          appointmentReadWhere(context),
          {
            status: {
              notIn: [
                AppointmentStatus.CANCELLED_CLIENT,
                AppointmentStatus.CANCELLED_SALON,
              ],
            },
          },
          { startTime: { lt: dayEnd }, endTime: { gt: dayStart } },
        ],
      }),
      locationId
        ? prisma.locationSettings.findUnique({
            where: { locationId },
            select: { slotIntervalMinutes: true },
          })
        : prisma.businessSettings.findUnique({
            where: { businessId },
            select: { slotIntervalMinutes: true },
          }),
      getAllServices(businessId, locationId, undefined, workerWhere),
      // Retired services are not in the catalog any more, but the visits booked
      // before they were retired still have to render. The client admits each of
      // these only for the workers who actually have such a visit in view.
      prisma.service.findMany({
        where: { businessId, archivedAt: { not: null } },
        select: { id: true, name: true, duration: true },
        orderBy: { name: "asc" },
      }),
    ]);

  const services = serviceRows.map((service, index) => ({
    id: service.id,
    name: service.name,
    duration:
      typeof service.duration === "number" ? service.duration : undefined,
    category: service.categoryId,
    color: SERVICE_COLORS[index % SERVICE_COLORS.length],
    resourceIds: service.workers.map((worker) => worker.id),
    data: service,
  }));
  const archivedServices = archivedServiceRows.map((service) => ({
    id: service.id,
    name: `${service.name} (arhivirano)`,
    duration: service.duration,
    color: ARCHIVED_SERVICE_COLOR,
  }));
  const serviceColors = new Map([
    ...services.map((service) => [String(service.id), service.color] as const),
    ...archivedServices.map(
      (service) => [String(service.id), service.color] as const,
    ),
  ]);
  const availability = await getSchedulerAvailability({
    businessId,
    locationId: locationId ?? null,
    workerIds: workers.map((worker) => worker.id),
    from: date,
    to: date,
    timeZone,
  });

  const resourceWorkers = workers.map((worker, index) => ({
    id: worker.id,
    name: worker.name ?? "Djelatnik",
    avatarUrl: worker.image,
    color: worker.color ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length],
  }));
  const events = appointments.map((appointment) => ({
    id: appointment.id,
    resourceId: appointment.workerId,
    resourceValues: {
      resourceId: appointment.workerId,
      serviceId: appointment.serviceId,
    },
    title: appointment.name,
    subtitle: APPOINTMENT_STATUS_LABELS[resolveAppointmentStatus(appointment)],
    start: appointment.startTime,
    end: appointment.endTime,
    color:
      serviceColors.get(String(appointment.serviceId)) ?? appointment.color,
    data: appointment,
  }));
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
  const canViewClients = hasPermission(
    context.actor,
    PERMISSIONS.CLIENTS_VIEW,
    permissionResource,
  );
  const allowEventOverlap =
    !!locationId &&
    hasPermission(
      context.actor,
      PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS,
      permissionResource,
    );
  const realtimeLocationIds = (
    context.activeLocation ? [context.activeLocation] : context.locations
  )
    .filter(
      (location) =>
        hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_VIEW_ALL, {
          businessId,
          locationId: location.id,
        }) ||
        hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_VIEW_OWN, {
          businessId,
          locationId: location.id,
          workerId: context.actor.workerId,
        }) ||
        hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_MANAGE_ALL, {
          businessId,
          locationId: location.id,
        }) ||
        hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_MANAGE_OWN, {
          businessId,
          locationId: location.id,
          workerId: context.actor.workerId,
        }),
    )
    .map((location) => location.id);
  const realtimeTopics = appointmentRealtimeTopics(realtimeLocationIds);

  return (
    <div className="min-w-0 space-y-5 pb-8">
      {!locationId ? (
        <div
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          role="status"
        >
          Prikaz svih lokacija služi samo za pregled. Odaberite konkretnu
          lokaciju za kreiranje, uređivanje i premještanje termina.
        </div>
      ) : null}
      <SchedulerPreviewClient
        resourceWorkers={resourceWorkers}
        initialEvents={events}
        services={services}
        archivedServices={archivedServices}
        availability={availability}
        date={date}
        locationId={locationId ?? null}
        realtimeTopics={realtimeTopics}
        canManageAppointments={canManageAppointments}
        canViewClients={canViewClients}
        allowEventOverlap={allowEventOverlap}
        timeZone={timeZone}
        slotDuration={settings?.slotIntervalMinutes ?? 15}
      />
    </div>
  );
}

export const dynamic = "force-dynamic";
