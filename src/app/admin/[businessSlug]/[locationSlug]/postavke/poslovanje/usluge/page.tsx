import { ServiceManager } from "~/components/admin/ServiceManager";
import { LocationServiceManager } from "~/components/admin/LocationServiceManager";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { BLOCKING_APPOINTMENT_STATUSES } from "~/lib/scheduling/appointmentOverlapOverride";

export default async function ServicesSettingsPage() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const isOwner = context.actor.businessRole === "OWNER";
  const canManageLocationServices =
    !!context.activeLocation &&
    hasPermission(context.actor, PERMISSIONS.SERVICES_MANAGE, {
      businessId,
      locationId: context.activeLocation.id,
    });
  if (!isOwner && !context.activeLocation) {
    return (
      <div className="rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Odaberite lokaciju</h1>
        <p className="mt-2 text-muted-foreground">
          Usluge voditelja uređuju se za jednu lokaciju. Odaberite je u
          izborniku na vrhu bočne navigacije.
        </p>
      </div>
    );
  }
  if (!isOwner && !canManageLocationServices) {
    return (
      <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
        Nemate pravo uređivati usluge u ovom kontekstu.
      </div>
    );
  }
  const [
    services,
    categories,
    settings,
    locationSettings,
    futureAppointmentCounts,
    appointmentCounts,
  ] = await Promise.all([
    prisma.service.findMany({
      relationLoadStrategy: "join",
      where: { businessId },
      include: {
        category: true,
        _count: { select: { workers: true } },
        locations: context.activeLocation
          ? { where: { locationId: context.activeLocation.id } }
          : false,
      },
      orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.serviceCategory.findMany({
      where: { businessId },
      orderBy: { name: "asc" },
    }),
    prisma.businessSettings.findUniqueOrThrow({
      where: { businessId },
      select: { currency: true },
    }),
    context.activeLocation
      ? prisma.locationSettings.findUnique({
          where: { locationId: context.activeLocation.id },
          select: { slotIntervalMinutes: true },
        })
      : Promise.resolve(null),
    // Business-wide on purpose: the service is a business record and applying a
    // window to what is already booked reaches every location that offers it.
    prisma.appointment.groupBy({
      by: ["serviceId"],
      where: {
        businessId,
        startTime: { gt: new Date() },
        status: { in: BLOCKING_APPOINTMENT_STATUSES },
      },
      _count: { _all: true },
    }),
    // Everything ever booked, cancellations included: deleting a service moves
    // the whole record onto another one, so the dialog has to say how much.
    prisma.appointment.groupBy({
      by: ["serviceId"],
      where: { businessId },
      _count: { _all: true },
    }),
  ]);
  const futureAppointmentsByService = new Map(
    futureAppointmentCounts.map((row) => [row.serviceId, row._count._all]),
  );
  const appointmentsByService = new Map(
    appointmentCounts.map((row) => [row.serviceId, row._count._all]),
  );
  // Retired services are listed apart rather than dropped: the owner needs to
  // see what was taken off the board, and to be able to put it back.
  const activeServices = services.filter((service) => !service.archivedAt);
  const archivedServices = services.filter((service) => service.archivedAt);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-12 pb-12">
      {isOwner && (
        <ServiceManager
          currency={settings.currency}
          slotIntervalMinutes={locationSettings?.slotIntervalMinutes ?? null}
          locationName={context.activeLocation?.name ?? null}
          initialCategories={categories}
          initialServices={activeServices.map((service) => ({
            id: service.id,
            name: service.name,
            description: service.description,
            duration: service.duration,
            price: service.price,
            categoryId: service.categoryId,
            category: service.category,
            workerCount: service._count.workers,
            unattendedOffsetMinutes: service.unattendedOffsetMinutes,
            unattendedDurationMinutes: service.unattendedDurationMinutes,
            futureAppointmentCount:
              futureAppointmentsByService.get(service.id) ?? 0,
            appointmentCount: appointmentsByService.get(service.id) ?? 0,
          }))}
          archivedServices={archivedServices.map((service) => ({
            id: service.id,
            name: service.name,
            categoryName: service.category?.name ?? null,
            appointmentCount: appointmentsByService.get(service.id) ?? 0,
          }))}
        />
      )}
      {canManageLocationServices && context.activeLocation && (
        <LocationServiceManager
          locationName={context.activeLocation.name}
          currency={settings.currency}
          canManageBookingIntervals={hasPermission(
            context.actor,
            PERMISSIONS.BOOKING_INTERVALS_MANAGE,
            {
              businessId,
              locationId: context.activeLocation.id,
            },
          )}
          initialServices={activeServices.map((service) => {
            const locationService = service.locations
              ? service.locations[0]
              : undefined;
            return {
              id: service.id,
              name: service.name,
              categoryName: service.category?.name ?? null,
              defaultPrice: service.price,
              defaultDuration: service.duration,
              enabled: locationService?.enabled ?? true,
              priceOverride: locationService?.priceOverride ?? null,
              durationOverride: locationService?.durationOverride ?? null,
              defaultSlotIntervalMinutes:
                locationSettings?.slotIntervalMinutes ?? 15,
              slotIntervalMinutes: locationService?.slotIntervalMinutes ?? null,
              unattendedDurationMinutes: service.unattendedDurationMinutes,
            };
          })}
        />
      )}
    </div>
  );
}

export const dynamic = "force-dynamic";
