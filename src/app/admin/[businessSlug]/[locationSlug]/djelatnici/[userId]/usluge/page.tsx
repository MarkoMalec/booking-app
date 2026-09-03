import { notFound } from "next/navigation";
import { WorkerServicesEditor } from "~/components/admin/WorkerServicesEditor";
import { getWorkerServiceAssignments } from "~/lib/admin/getWorkerDetail";
import { prisma } from "~/lib/prisma";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";

export default async function UslugeTab({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (
    !location ||
    !hasPermission(context.actor, PERMISSIONS.WORKERS_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    })
  )
    notFound();
  const businessId = context.business.id;

  const [user, services, settings, locationSettings] = await Promise.all([
    getWorkerServiceAssignments(businessId, userId, location.id),
    prisma.service.findMany({
      relationLoadStrategy: "join",
      where: {
        businessId,
        archivedAt: null,
        locations: { some: { locationId: location.id, enabled: true } },
      },
      include: {
        category: true,
        locations: { where: { locationId: location.id }, take: 1 },
      },
      orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.businessSettings.findUniqueOrThrow({
      where: { businessId },
      select: { currency: true },
    }),
    prisma.locationSettings.findUniqueOrThrow({
      where: { locationId: location.id },
      select: { slotIntervalMinutes: true },
    }),
  ]);
  if (!user?.workerProfile) notFound();
  const assignments = new Map(
    user.workerProfile.services.map((entry) => [entry.serviceId, entry]),
  );
  return (
    <WorkerServicesEditor
      workerId={user.workerProfile.id}
      currency={settings.currency}
      canManageBookingIntervals={hasPermission(
        context.actor,
        PERMISSIONS.BOOKING_INTERVALS_MANAGE,
        { businessId, locationId: location.id },
      )}
      services={services.map((service) => ({
        id: service.id,
        name: service.name,
        categoryName: service.category?.name ?? null,
        defaultDuration:
          service.locations[0]?.durationOverride ?? service.duration,
        price: service.locations[0]?.priceOverride ?? service.price,
        enabled: assignments.has(service.id),
        customDuration: assignments.get(service.id)?.customDuration ?? null,
        customPrice: assignments.get(service.id)?.customPrice ?? null,
        defaultSlotIntervalMinutes:
          service.locations[0]?.slotIntervalMinutes ??
          locationSettings.slotIntervalMinutes,
        slotIntervalMinutes:
          assignments.get(service.id)?.locationSettings[0]
            ?.slotIntervalMinutes ?? null,
        unattendedOffsetMinutes: service.unattendedOffsetMinutes,
        unattendedDurationMinutes: service.unattendedDurationMinutes,
      }))}
    />
  );
}
