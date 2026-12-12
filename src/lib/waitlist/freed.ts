import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import { findWaitlistMatches, WAITLIST_CANDIDATE_SELECT } from "./matching.ts";
import { narrowToFreedWindow, slotFitsFreedWindow } from "./freedWindow.ts";

/** How far back a cancellation still counts as "just freed". */
const RECENT_MS = 24 * 60 * 60_000;

export type FreedSlotSuggestion = {
  startTime: string;
  endTime: string;
  workerName: string;
  /** Waiting clients this exact slot fits, queue order. */
  candidates: Array<{
    entryId: string;
    name: string;
    hasEmail: boolean;
    slot: { startTime: string; workerId: number };
  }>;
};

/**
 * The earliest upcoming slot freed by a recent cancellation that somebody on
 * the waiting list can take. Read-only, and bounded: three cancelled windows
 * and a dozen slot lookups at most, so the page stays fast.
 */
export async function findFreedSlotSuggestion(input: {
  businessId: string;
  locationId: string;
  timezone: string;
  now?: Date;
}): Promise<FreedSlotSuggestion | null> {
  const now = input.now ?? new Date();
  const freed = await prisma.appointment.findMany({
    where: {
      businessId: input.businessId,
      locationId: input.locationId,
      status: { in: ["CANCELLED_CLIENT", "CANCELLED_SALON"] },
      startTime: { gt: now },
      updatedAt: { gte: new Date(now.getTime() - RECENT_MS) },
    },
    orderBy: { startTime: "asc" },
    take: 3,
    select: {
      startTime: true,
      endTime: true,
      workerId: true,
      worker: { select: { user: { select: { name: true } } } },
    },
  });

  for (const window of freed) {
    const date = formatInTimeZone(
      window.startTime,
      input.timezone,
      "yyyy-MM-dd",
    );
    const day = new Date(`${date}T00:00:00.000Z`);
    const entries = await prisma.waitlistEntry.findMany({
      where: {
        businessId: input.businessId,
        locationId: input.locationId,
        status: "ACTIVE",
        earliestDate: { lte: day },
        latestDate: { gte: day },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 20,
      select: { ...WAITLIST_CANDIDATE_SELECT, name: true, email: true },
    });
    // The matcher keeps one slot per request per day, so each request is
    // narrowed to the freed window first; otherwise an earlier slot that day
    // would hide the one that just opened.
    const local = (date: Date) =>
      formatInTimeZone(date, input.timezone, "HH:mm");
    const narrowed = entries.flatMap(
      (entry) =>
        narrowToFreedWindow(entry, {
          firstStart: local(window.startTime),
          lastStart: local(new Date(window.endTime.getTime() - 60_000)),
          workerId: window.workerId,
        }) ?? [],
    );
    if (narrowed.length === 0) continue;

    const matches = await findWaitlistMatches({
      businessId: input.businessId,
      locationId: input.locationId,
      entries: narrowed,
      dates: [date],
      now,
      maxSlotLookups: 4,
    });
    const candidates = matches
      .filter((match) =>
        slotFitsFreedWindow(match.slot, {
          startTime: window.startTime,
          endTime: window.endTime,
          workerId: window.workerId,
        }),
      )
      .map((match) => {
        const entry = entries.find(
          (candidate) => candidate.id === match.entry.id,
        )!;
        return {
          entryId: entry.id,
          name: entry.name,
          hasEmail: Boolean(entry.email),
          slot: {
            startTime: match.slot.startTime,
            workerId: match.slot.workerId,
          },
        };
      });
    if (candidates.length === 0) continue;

    return {
      startTime: window.startTime.toISOString(),
      endTime: window.endTime.toISOString(),
      workerName: window.worker.user.name ?? "djelatnik",
      candidates,
    };
  }
  return null;
}
