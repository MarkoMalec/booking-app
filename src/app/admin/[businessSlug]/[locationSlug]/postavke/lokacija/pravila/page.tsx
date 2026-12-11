import { notFound } from "next/navigation";
import { BookingRulesForm } from "~/components/admin/location-settings/BookingRulesForm";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function BookingRulesSettingsPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) notFound();

  const [settings, unattendedServiceCount] = await Promise.all([
    prisma.locationSettings.findUniqueOrThrow({
      where: { locationId: location.id },
      select: {
        bookingHorizonDays: true,
        minimumLeadMinutes: true,
        slotIntervalMinutes: true,
        multiServiceBookingMode: true,
        maxInterServiceWaitMinutes: true,
      },
    }),
    prisma.service.count({
      where: {
        businessId: context.business.id,
        archivedAt: null,
        unattendedDurationMinutes: { not: null },
        locations: { some: { locationId: location.id, enabled: true } },
      },
    }),
  ]);

  return (
    <BookingRulesForm
      canManageBookingIntervals={hasPermission(
        context.actor,
        PERMISSIONS.BOOKING_INTERVALS_MANAGE,
        { businessId: context.business.id, locationId: location.id },
      )}
      unattendedServiceCount={unattendedServiceCount}
      initial={{
        bookingHorizonDays: settings.bookingHorizonDays,
        minimumLeadMinutes: settings.minimumLeadMinutes,
        slotIntervalMinutes: settings.slotIntervalMinutes,
        multiServiceBookingMode: settings.multiServiceBookingMode,
        maxInterServiceWaitMinutes: settings.maxInterServiceWaitMinutes as
          0 | 5 | 10 | 15,
      }}
    />
  );
}

export const dynamic = "force-dynamic";
