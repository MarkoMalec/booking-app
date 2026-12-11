import { ServiceCatalog } from "~/components/admin/ServiceCatalog";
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
  // Retired services travel in the same list as the rest and are separated by a
  // filter, not by a second section: the page must not grow a block that is
  // scrolled past every single time.
  return (
    <div className="mx-auto w-full max-w-5xl pb-12">
      <ServiceCatalog
        currency={settings.currency}
        canManageCatalog={isOwner}
        location={
          context.activeLocation && canManageLocationServices
            ? {
                name: context.activeLocation.name,
                canManage: true,
                canManageBookingIntervals: hasPermission(
                  context.actor,
                  PERMISSIONS.BOOKING_INTERVALS_MANAGE,
                  { businessId, locationId: context.activeLocation.id },
                ),
                defaultSlotIntervalMinutes:
                  locationSettings?.slotIntervalMinutes ?? 15,
              }
            : null
        }
        categories={categories.map((category) => ({
          id: category.id,
          name: category.name,
        }))}
        services={services.map((service) => {
          const locationService = service.locations
            ? service.locations[0]
            : undefined;
          return {
            id: service.id,
            name: service.name,
            description: service.description,
            duration: service.duration,
            price: service.price,
            color: service.color,
            categoryId: service.categoryId,
            categoryName: service.category?.name ?? null,
            workerCount: service._count.workers,
            unattendedOffsetMinutes: service.unattendedOffsetMinutes,
            unattendedDurationMinutes: service.unattendedDurationMinutes,
            futureAppointmentCount:
              futureAppointmentsByService.get(service.id) ?? 0,
            appointmentCount: appointmentsByService.get(service.id) ?? 0,
            archived: service.archivedAt !== null,
            location: context.activeLocation
              ? {
                  enabled: locationService?.enabled ?? true,
                  priceOverride: locationService?.priceOverride ?? null,
                  durationOverride: locationService?.durationOverride ?? null,
                  slotIntervalMinutes:
                    locationService?.slotIntervalMinutes ?? null,
                }
              : null,
          };
        })}
      />
    </div>
  );
}

export const dynamic = "force-dynamic";
