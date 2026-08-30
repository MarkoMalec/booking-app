import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import { windowDates } from "./contracts.ts";
import { sendWaitlistDispatches } from "./dispatch.ts";
import { runWaitlist } from "./engine.ts";
import { calendarDateString, locationToday } from "./entries.ts";

/**
 * The "a cancelled appointment fills itself" path.
 *
 * Callers hand over the windows that just became free; this resolves them to
 * calendar days at each location and re-runs the waiting list for those days.
 * Always call it from `after()`: a cancellation must never wait on slot
 * generation, let alone on Resend.
 */

export type FreedWindow = {
  locationId: string;
  startTime: Date;
  endTime: Date;
};

/** Calendar days a freed appointment touches, in the location's own time. */
function freedWindowDates(window: FreedWindow, timezone: string) {
  const first = formatInTimeZone(window.startTime, timezone, "yyyy-MM-dd");
  const last = formatInTimeZone(window.endTime, timezone, "yyyy-MM-dd");
  return first === last ? [first] : [first, last];
}

export async function refillFromWaitlist(input: {
  businessId: string;
  freed: FreedWindow[];
  now?: Date;
}): Promise<{ offersCreated: number }> {
  if (input.freed.length === 0) return { offersCreated: 0 };

  const locationIds = [...new Set(input.freed.map((w) => w.locationId))];
  const locations = await prisma.location.findMany({
    where: { id: { in: locationIds }, businessId: input.businessId },
    select: { id: true, timezone: true },
  });
  const timezones = new Map(
    locations.map((location) => [location.id, location.timezone]),
  );

  const datesByLocation = new Map<string, Set<string>>();
  for (const window of input.freed) {
    const timezone = timezones.get(window.locationId);
    if (!timezone) continue;
    const dates =
      datesByLocation.get(window.locationId) ?? new Set<string>();
    for (const date of freedWindowDates(window, timezone)) dates.add(date);
    datesByLocation.set(window.locationId, dates);
  }

  let offersCreated = 0;
  for (const [locationId, dates] of datesByLocation) {
    const result = await runWaitlist({
      locationId,
      businessId: input.businessId,
      dates: [...dates],
      now: input.now,
    });
    if (result.dispatches.length === 0) continue;
    await sendWaitlistDispatches(result.dispatches);
    offersCreated += result.offersCreated;
  }
  return { offersCreated };
}

/**
 * How many people are waiting for a day, for the "3 clients are waiting for
 * this slot" hint staff see before they confirm a cancellation.
 */
export async function countWaitingForWindows(input: {
  businessId: string;
  freed: FreedWindow[];
}): Promise<number> {
  if (input.freed.length === 0) return 0;
  const locations = await prisma.location.findMany({
    where: {
      id: { in: [...new Set(input.freed.map((w) => w.locationId))] },
      businessId: input.businessId,
    },
    select: { id: true, timezone: true },
  });
  const timezones = new Map(
    locations.map((location) => [location.id, location.timezone]),
  );

  const clauses = input.freed.flatMap((window) => {
    const timezone = timezones.get(window.locationId);
    if (!timezone) return [];
    return freedWindowDates(window, timezone).map((date) => {
      const day = new Date(`${date}T00:00:00.000Z`);
      return {
        locationId: window.locationId,
        earliestDate: { lte: day },
        latestDate: { gte: day },
      };
    });
  });
  if (clauses.length === 0) return 0;

  return prisma.waitlistEntry.count({
    where: {
      businessId: input.businessId,
      status: { in: ["ACTIVE", "OFFERED"] },
      OR: clauses,
    },
  });
}

/**
 * The catch-all sweep.
 *
 * Cancellations and moves notify the list on the spot, but availability also
 * changes in ways no single write can hook: a shift is added, a closure is
 * removed, an absence is deleted, the booking horizon rolls forward onto a day
 * somebody asked about weeks ago. Re-running the list for the days people are
 * actually waiting on catches all of it, and costs nothing where nobody is
 * waiting.
 */
export async function sweepWaitlist(
  input: {
    now?: Date;
    maxLocations?: number;
    maxDatesPerLocation?: number;
  } = {},
): Promise<{ locations: number; offersCreated: number }> {
  const now = input.now ?? new Date();
  const maxDates = input.maxDatesPerLocation ?? 21;
  const locations = await prisma.location.findMany({
    where: {
      status: "ACTIVE",
      settings: { waitlistEnabled: true, waitlistMode: { not: "MANUAL" } },
      waitlistEntries: { some: { status: "ACTIVE" } },
    },
    select: { id: true, businessId: true, timezone: true },
    take: input.maxLocations ?? 50,
  });

  let offersCreated = 0;
  for (const location of locations) {
    const today = locationToday(location.timezone, now);
    const entries = await prisma.waitlistEntry.findMany({
      where: {
        locationId: location.id,
        status: "ACTIVE",
        latestDate: { gte: new Date(`${today}T00:00:00.000Z`) },
      },
      select: { earliestDate: true, latestDate: true, daysOfWeek: true },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 200,
    });

    const dates = new Set<string>();
    for (const entry of entries) {
      if (dates.size >= maxDates) break;
      const days = windowDates(
        {
          earliestDate: calendarDateString(entry.earliestDate),
          latestDate: calendarDateString(entry.latestDate),
          daysOfWeek: entry.daysOfWeek,
          earliestTime: null,
          latestTime: null,
        },
        today,
      );
      for (const date of days) {
        dates.add(date);
        if (dates.size >= maxDates) break;
      }
    }
    if (dates.size === 0) continue;

    const result = await runWaitlist({
      locationId: location.id,
      businessId: location.businessId,
      dates: [...dates],
      now,
    });
    if (result.dispatches.length === 0) continue;
    await sendWaitlistDispatches(result.dispatches);
    offersCreated += result.offersCreated;
  }
  return { locations: locations.length, offersCreated };
}
