import { BusinessScheduleEditor } from "~/components/admin/SchedulingSettingsForm";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import {
  waitlistSettingsFrom,
  WAITLIST_SETTINGS_SELECT,
} from "~/lib/waitlist/settings";

export default async function SalonSchedulingPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (
    !location ||
    !hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          Odaberite lokaciju koju vodite
        </h1>
        <p className="mt-2 text-muted-foreground">
          Radno vrijeme i booking pravila uvijek pripadaju jednoj lokaciji.
        </p>
      </div>
    );
  }
  const unattendedServiceCount = await prisma.service.count({
    where: {
      businessId: context.business.id,
      archivedAt: null,
      unattendedDurationMinutes: { not: null },
      locations: { some: { locationId: location.id, enabled: true } },
    },
  });
  const data = await prisma.location.findUniqueOrThrow({
    relationLoadStrategy: "join",
    where: { id: location.id },
    select: {
      timezone: true,
      settings: {
        select: {
          bookingHorizonDays: true,
          minimumLeadMinutes: true,
          slotIntervalMinutes: true,
          onlineBookingSlotMode: true,
          multiServiceBookingMode: true,
          maxInterServiceWaitMinutes: true,
          clientCancellationEnabled: true,
          clientCancellationCutoffMinutes: true,
          ...WAITLIST_SETTINGS_SELECT,
        },
      },
      openingHours: {
        orderBy: { dayOfWeek: "asc" },
        select: {
          dayOfWeek: true,
          opensAt: true,
          closesAt: true,
          isClosed: true,
        },
      },
      closures: {
        where: { endsAt: { gt: new Date() } },
        orderBy: { startsAt: "asc" },
        select: { startsAt: true, endsAt: true, reason: true },
      },
    },
  });
  if (!data.settings) return null;
  const waitlist = waitlistSettingsFrom(data.settings);

  return (
    <BusinessScheduleEditor
      waitlistEntitled={context.entitlements.features.waitlist}
      unattendedServiceCount={unattendedServiceCount}
      canManageBookingIntervals={hasPermission(
        context.actor,
        PERMISSIONS.BOOKING_INTERVALS_MANAGE,
        { businessId: context.business.id, locationId: location.id },
      )}
      initialSettings={{
        ...waitlist,
        timezone: data.timezone,
        bookingHorizonDays: data.settings.bookingHorizonDays,
        minimumLeadMinutes: data.settings.minimumLeadMinutes,
        slotIntervalMinutes: data.settings.slotIntervalMinutes,
        onlineBookingSlotMode: data.settings.onlineBookingSlotMode,
        multiServiceBookingMode: data.settings.multiServiceBookingMode,
        maxInterServiceWaitMinutes: data.settings.maxInterServiceWaitMinutes as
          0 | 5 | 10 | 15,
        clientCancellationEnabled: data.settings.clientCancellationEnabled,
        clientCancellationCutoffMinutes:
          data.settings.clientCancellationCutoffMinutes,
        openingHours: data.openingHours.map(
          ({ dayOfWeek, opensAt, closesAt, isClosed }) => ({
            dayOfWeek,
            opensAt,
            closesAt,
            isClosed,
          }),
        ),
        closures: data.closures.map((entry) => ({
          startsAt: entry.startsAt.toISOString(),
          endsAt: entry.endsAt.toISOString(),
          reason: entry.reason ?? "",
        })),
      }}
    />
  );
}

export const dynamic = "force-dynamic";
