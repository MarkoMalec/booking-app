import { LocationsManager } from "~/components/admin/locations/LocationsManager";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function LocationsPage() {
  const context = await getDashboardPageContext();
  const canCreate = hasPermission(context.actor, PERMISSIONS.LOCATIONS_CREATE, {
    businessId: context.business.id,
  });
  const canManageAnyLocation = context.locations.some((location) =>
    hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    }),
  );
  if (!canCreate && !canManageAnyLocation) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Nemate pristup lokacijama</h1>
        <p className="mt-2 text-muted-foreground">
          Lokacije mogu uređivati vlasnici i ovlašteni voditelji.
        </p>
      </div>
    );
  }
  const visibleLocationIds = context.locations.map((location) => location.id);
  const locations = await prisma.location.findMany({
    where: {
      businessId: context.business.id,
      id: { in: visibleLocationIds },
      status: "ACTIVE",
    },
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    include: {
      _count: {
        select: {
          memberships: { where: { status: "ACTIVE", role: "MANAGER" } },
          appointments: { where: { startTime: { gte: new Date() } } },
        },
      },
    },
  });
  const workerCounts = await prisma.workerLocationAssignment.groupBy({
    by: ["locationId"],
    where: {
      businessId: context.business.id,
      locationId: { in: visibleLocationIds },
      startsAt: { lte: new Date() },
      OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
    },
    _count: { workerId: true },
  });
  const countByLocation = new Map(
    workerCounts.map((entry) => [entry.locationId, entry._count.workerId]),
  );
  return (
    <div className="mx-auto w-full max-w-6xl pb-12">
      <LocationsManager
        canCreate={canCreate}
        canArchive={context.actor.businessRole === "OWNER"}
        locations={locations.map((location) => ({
          id: location.id,
          name: location.name,
          slug: location.slug,
          addressLine1: location.addressLine1,
          addressLine2: location.addressLine2,
          postalCode: location.postalCode,
          city: location.city,
          countryCode: location.countryCode,
          contactEmail: location.contactEmail,
          contactPhone: location.contactPhone,
          timezone: location.timezone,
          publicBookingEnabled: location.publicBookingEnabled,
          workerCount: countByLocation.get(location.id) ?? 0,
          managerCount: location._count.memberships,
          upcomingAppointmentCount: location._count.appointments,
          canEdit: hasPermission(
            context.actor,
            PERMISSIONS.LOCATION_SETTINGS_MANAGE,
            { businessId: context.business.id, locationId: location.id },
          ),
        }))}
      />
    </div>
  );
}
