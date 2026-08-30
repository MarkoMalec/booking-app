import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import {
  generatePublicSlots,
  SchedulingError,
  type PublicGeneratedSlot,
} from "../scheduling/slotGenerator.ts";
import {
  calendarDateString,
} from "./entries.ts";
import { windowCoversDate, windowCoversTime } from "./contracts.ts";

/**
 * Turning waiting-list requests into concrete, bookable slots.
 *
 * The whole point of doing it here rather than "an appointment was cancelled,
 * tell everyone" is duration: a freed 30-minute gap is worthless to somebody
 * waiting for a two-hour treatment. Matching therefore runs through the very
 * same slot generator the public booking form uses, so an offer is always a
 * slot the client could have booked themselves — employee qualifications,
 * shifts, breaks, closures, lead time and the location's own "which starts do
 * we expose online" policy all included.
 */

/** How many (date x service-set) slot lookups one run may perform. */
export const MAX_SLOT_LOOKUPS_PER_RUN = 60;

export type WaitlistCandidateEntry = {
  id: string;
  serviceIds: number[];
  workerId: number | null;
  earliestDate: Date;
  latestDate: Date;
  daysOfWeek: number[];
  earliestTime: string | null;
  latestTime: string | null;
  priority: number;
  createdAt: Date;
};

export type WaitlistMatch = {
  entry: WaitlistCandidateEntry;
  date: string;
  slot: PublicGeneratedSlot;
};

/** Prisma selection every matching caller needs. */
export const WAITLIST_CANDIDATE_SELECT = {
  id: true,
  serviceIds: true,
  workerId: true,
  earliestDate: true,
  latestDate: true,
  daysOfWeek: true,
  earliestTime: true,
  latestTime: true,
  priority: true,
  createdAt: true,
} as const;

function entryWindow(entry: WaitlistCandidateEntry) {
  return {
    earliestDate: calendarDateString(entry.earliestDate),
    latestDate: calendarDateString(entry.latestDate),
    daysOfWeek: entry.daysOfWeek,
    earliestTime: entry.earliestTime,
    latestTime: entry.latestTime,
  };
}

/** Entries asking for the same services from the same person share a lookup. */
function lookupKey(entry: WaitlistCandidateEntry) {
  return `${entry.serviceIds.join(",")}|${entry.workerId ?? "any"}`;
}

/** The queue order: staff-boosted first, then longest waiting. */
export function compareQueuePosition(
  left: WaitlistCandidateEntry,
  right: WaitlistCandidateEntry,
) {
  if (left.priority !== right.priority) return right.priority - left.priority;
  return left.createdAt.getTime() - right.createdAt.getTime();
}

/**
 * Every (entry, slot) pair that could be offered right now, best slot first
 * for each entry. Read-only: it creates nothing and sends nothing.
 */
export async function findWaitlistMatches(input: {
  businessId: string;
  locationId: string;
  entries: WaitlistCandidateEntry[];
  /** Calendar dates, in location time, worth re-checking. */
  dates: string[];
  now?: Date;
  maxSlotLookups?: number;
}): Promise<WaitlistMatch[]> {
  if (input.entries.length === 0 || input.dates.length === 0) return [];

  const budget = input.maxSlotLookups ?? MAX_SLOT_LOOKUPS_PER_RUN;
  const dates = [...new Set(input.dates)].sort();
  const groups = new Map<string, WaitlistCandidateEntry[]>();
  for (const entry of input.entries) {
    const key = lookupKey(entry);
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }

  const matches: WaitlistMatch[] = [];
  let lookups = 0;

  for (const date of dates) {
    for (const group of groups.values()) {
      const interested = group.filter((entry) =>
        windowCoversDate(entryWindow(entry), date),
      );
      if (interested.length === 0) continue;
      if (lookups >= budget) return sortMatches(matches);
      lookups += 1;

      const sample = interested[0]!;
      let slots: PublicGeneratedSlot[];
      try {
        slots = await generatePublicSlots({
          businessId: input.businessId,
          locationId: input.locationId,
          serviceIds: sample.serviceIds,
          workerId: sample.workerId ?? undefined,
          date,
          now: input.now,
          database: prisma,
        });
      } catch (error) {
        // A request whose services or employee no longer line up simply has no
        // match today; it must never abort the run for everybody else.
        if (error instanceof SchedulingError) continue;
        throw error;
      }
      if (slots.length === 0) continue;

      for (const entry of interested) {
        const window = entryWindow(entry);
        const slot = slots.find((candidate) =>
          windowCoversTime(
            window,
            formatInTimeZone(
              new Date(candidate.startTime),
              candidate.timeZone,
              "HH:mm",
            ),
          ),
        );
        if (slot) matches.push({ entry, date, slot });
      }
    }
  }
  return sortMatches(matches);
}

/** Earliest slot first, and within one slot the queue order. */
function sortMatches(matches: WaitlistMatch[]) {
  return matches.sort((left, right) => {
    const byStart =
      new Date(left.slot.startTime).getTime() -
      new Date(right.slot.startTime).getTime();
    if (byStart !== 0) return byStart;
    return compareQueuePosition(left.entry, right.entry);
  });
}
