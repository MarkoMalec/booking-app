import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { businessSettingsPatchSchema } from "~/lib/scheduling/contracts";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { hasPermission } from "~/lib/authorization/check";
import { permissionDeniedResponse } from "~/lib/api/authorization";

export async function GET() {
  const access = await requireLocationPermission(
    PERMISSIONS.LOCATION_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;

  const location = await prisma.location.findUnique({
    where: { id: access.location.id },
    include: {
      settings: true,
      openingHours: { orderBy: { dayOfWeek: "asc" } },
      closures: { orderBy: { startsAt: "asc" } },
    },
  });
  if (!location?.settings) {
    return NextResponse.json(
      { error: "Scheduling settings are missing." },
      { status: 404 },
    );
  }
  return NextResponse.json({
    ...location.settings,
    timezone: location.timezone,
    openingHours: location.openingHours,
    closures: location.closures,
    waitlistEntitled: access.context.entitlements.features.waitlist,
  });
}

export async function PUT(request: NextRequest) {
  const access = await requireLocationPermission(
    PERMISSIONS.LOCATION_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const businessId = access.context.business.id;
  const locationId = access.location.id;

  const parsed = businessSettingsPatchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid scheduling settings.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  // `?scope=all` copies the booking rules to every location this member
  // manages. Hours, closures and timezone are a location's own, so not here.
  const applyToAll = request.nextUrl.searchParams.get("scope") === "all";
  if (
    applyToAll &&
    (parsed.data.openingHours !== undefined ||
      parsed.data.closures !== undefined ||
      parsed.data.timezone !== undefined)
  ) {
    return NextResponse.json(
      { error: "Radno vrijeme se ne može kopirati na sve lokacije." },
      { status: 400 },
    );
  }
  const locationIds = applyToAll
    ? access.context.locations
        .filter((candidate) =>
          hasPermission(
            access.context.actor,
            PERMISSIONS.LOCATION_SETTINGS_MANAGE,
            { businessId, locationId: candidate.id },
          ),
        )
        .map((candidate) => candidate.id)
    : [locationId];
  if (
    parsed.data.slotIntervalMinutes !== undefined &&
    locationIds.some(
      (id) =>
        !hasPermission(
          access.context.actor,
          PERMISSIONS.BOOKING_INTERVALS_MANAGE,
          { businessId, locationId: id },
        ),
    )
  ) {
    return permissionDeniedResponse();
  }

  if (
    parsed.data.waitlistEnabled &&
    !access.context.entitlements.features.waitlist
  ) {
    return NextResponse.json(
      {
        error:
          "Lista čekanja nije uključena u vaš paket. Aktivirajte pretplatu za tu mogućnost.",
        code: "PLAN_LIMIT_REACHED",
      },
      { status: 402 },
    );
  }

  if (parsed.data.timezone !== undefined) {
    try {
      new Intl.DateTimeFormat("en", {
        timeZone: parsed.data.timezone,
      }).format();
    } catch {
      return NextResponse.json(
        { error: "Invalid IANA timezone." },
        { status: 400 },
      );
    }
  }

  const { openingHours, closures, timezone, ...settings } = parsed.data;
  // Only the keys the caller actually sent are written, so a page that edits
  // opening hours cannot silently reset the waiting list it never showed.
  const bookingSettings = Object.fromEntries(
    Object.entries(settings).filter(([, value]) => value !== undefined),
  );
  const saved = await prisma.$transaction(async (transaction) => {
    const workerIds = await transaction.worker.findMany({
      where: {
        businessId,
        OR: [
          {
            locationAssignments: { some: { locationId: { in: locationIds } } },
          },
          {
            transfers: {
              some: {
                destinationLocationId: { in: locationIds },
                status: "APPROVED",
                endsAt: { gt: new Date() },
              },
            },
          },
        ],
      },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    for (const worker of workerIds) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${worker.id}::integer)`;
    }
    if (timezone !== undefined) {
      await transaction.location.update({
        where: { id: locationId },
        data: { timezone },
      });
    }
    if (Object.keys(bookingSettings).length > 0) {
      for (const id of locationIds) {
        await transaction.locationSettings.upsert({
          where: { locationId: id },
          create: { businessId, locationId: id, ...bookingSettings },
          update: bookingSettings,
        });
      }
    }
    if (openingHours !== undefined) {
      await transaction.locationOpeningHour.deleteMany({
        where: { locationId },
      });
      await transaction.locationOpeningHour.createMany({
        data: openingHours.map((entry) => ({
          locationId,
          ...entry,
        })),
      });
    }
    if (closures !== undefined) {
      await transaction.locationClosure.deleteMany({
        where: { locationId },
      });
      if (closures.length) {
        await transaction.locationClosure.createMany({
          data: closures.map((entry) => ({
            locationId,
            ...entry,
          })),
        });
      }
    }
    return transaction.location.findUniqueOrThrow({
      where: { id: locationId },
      include: {
        settings: true,
        openingHours: { orderBy: { dayOfWeek: "asc" } },
        closures: { orderBy: { startsAt: "asc" } },
      },
    });
  });

  return NextResponse.json(saved);
}
