import { addMinutes } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { Prisma } from "@prisma/client";
import { canUseWaitlist } from "../billing/publicAccess.ts";
import { prisma } from "../prisma.ts";
import type { PublicGeneratedSlot } from "../scheduling/slotGenerator.ts";
import { windowDates } from "./contracts.ts";
import { narrowToFreedWindow } from "./freedWindow.ts";
import {
  calendarDateString,
  issueWaitlistToken,
  locationToday,
  WaitlistError,
} from "./entries.ts";
import {
  compareQueuePosition,
  findWaitlistMatches,
  WAITLIST_CANDIDATE_SELECT,
  type WaitlistMatch,
} from "./matching.ts";
import {
  waitlistSettingsFrom,
  WAITLIST_SETTINGS_SELECT,
  type WaitlistSettings,
} from "./settings.ts";

/**
 * The waiting-list engine: who gets told about a freed slot, and for how long.
 *
 * Three rules do all the work.
 *
 *  1. An entry holds at most one open offer. It leaves the queue (`OFFERED`)
 *     while it decides and comes back (`ACTIVE`) if it does not answer, so a
 *     client can never be tied up by a slot they are ignoring.
 *  2. `ACTIVE -> OFFERED` is the claim. Two runs racing over the same entry
 *     cannot both notify it, without any lock being held across slot
 *     generation.
 *  3. A slot is offered to one entry at most once, ever. Silence is an answer,
 *     and re-offering the same time to somebody who already ignored it is the
 *     fastest way to have a salon switch the whole feature off.
 */

export type WaitlistDispatch =
  | {
      kind: "OFFER";
      entryId: string;
      offerId: string;
      /** Raw token; only ever available at creation time. */
      token: string;
    }
  | { kind: "CLOSED"; entryId: string; reason: string };

export type WaitlistRunResult = {
  offersCreated: number;
  dispatches: WaitlistDispatch[];
};

const EMPTY_RUN: WaitlistRunResult = { offersCreated: 0, dispatches: [] };

/** Entries considered in one run. Deep queues are drained across runs. */
const MAX_ENTRIES_PER_RUN = 200;

type LocationContext = {
  businessId: string;
  locationId: string;
  timezone: string;
  minimumLeadMinutes: number;
  settings: WaitlistSettings;
};

export async function loadLocationContext(
  locationId: string,
  businessId?: string,
): Promise<LocationContext | null> {
  const location = await prisma.location.findFirst({
    where: {
      id: locationId,
      status: "ACTIVE",
      ...(businessId ? { businessId } : {}),
    },
    select: {
      businessId: true,
      timezone: true,
      settings: {
        select: { minimumLeadMinutes: true, ...WAITLIST_SETTINGS_SELECT },
      },
    },
  });
  if (!location?.settings) return null;
  // A lapsed plan must stop the engine, not just the e-mail: otherwise a
  // SEQUENTIAL offer would hold a slot for a message nobody can receive.
  if (!(await canUseWaitlist(location.businessId))) return null;
  return {
    businessId: location.businessId,
    locationId,
    timezone: location.timezone,
    minimumLeadMinutes: location.settings.minimumLeadMinutes,
    settings: waitlistSettingsFrom(location.settings),
  };
}

/**
 * How long the client has to answer: the configured window, but never past the
 * point where the slot itself could no longer be booked.
 */
export function offerDeadline(
  slotStart: Date,
  now: Date,
  context: Pick<LocationContext, "minimumLeadMinutes" | "settings">,
): Date | null {
  const latestBookable = addMinutes(slotStart, -context.minimumLeadMinutes);
  const window = addMinutes(now, context.settings.waitlistResponseMinutes);
  const deadline = window < latestBookable ? window : latestBookable;
  return deadline.getTime() > now.getTime() ? deadline : null;
}

function slotKey(slot: PublicGeneratedSlot) {
  return `${slot.workerId}|${slot.startTime}`;
}

function offerHistoryKey(entryId: string, workerId: number, startTime: string) {
  return `${entryId}|${workerId}|${startTime}`;
}

/**
 * Offers whatever is bookable right now to whoever is waiting for it.
 *
 * `dates` narrows the search to the days something actually changed on. The
 * caller sends the returned dispatches; nothing is e-mailed from here, so the
 * engine stays usable from a transaction, a sweep and a test alike.
 */
export async function runWaitlist(input: {
  locationId: string;
  businessId?: string;
  /** Calendar dates in location time. Empty means "nothing changed". */
  dates: string[];
  now?: Date;
  maxOffers?: number;
}): Promise<WaitlistRunResult> {
  const now = input.now ?? new Date();
  const context = await loadLocationContext(input.locationId, input.businessId);
  if (!context?.settings.waitlistEnabled) return EMPTY_RUN;
  if (context.settings.waitlistMode === "MANUAL") return EMPTY_RUN;

  const today = locationToday(context.timezone, now);
  const dates = [...new Set(input.dates)]
    .filter((date) => date >= today)
    .sort();
  if (dates.length === 0) return EMPTY_RUN;

  const entries = await prisma.waitlistEntry.findMany({
    where: {
      locationId: context.locationId,
      businessId: context.businessId,
      status: "ACTIVE",
      earliestDate: {
        lte: new Date(`${dates[dates.length - 1]!}T00:00:00.000Z`),
      },
      latestDate: { gte: new Date(`${dates[0]!}T00:00:00.000Z`) },
    },
    select: WAITLIST_CANDIDATE_SELECT,
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: MAX_ENTRIES_PER_RUN,
  });
  if (entries.length === 0) return EMPTY_RUN;

  const matches = await findWaitlistMatches({
    businessId: context.businessId,
    locationId: context.locationId,
    entries,
    dates,
    now,
  });
  if (matches.length === 0) return EMPTY_RUN;

  return dispatchMatches({ context, matches, now, maxOffers: input.maxOffers });
}

async function dispatchMatches(input: {
  context: LocationContext;
  matches: WaitlistMatch[];
  now: Date;
  maxOffers?: number;
}): Promise<WaitlistRunResult> {
  const { context, matches, now } = input;
  const entryIds = [...new Set(matches.map((match) => match.entry.id))];
  const startTimes = [
    ...new Set(
      matches.map((match) => new Date(match.slot.startTime).getTime()),
    ),
  ].map((value) => new Date(value));

  const [history, live] = await Promise.all([
    prisma.waitlistOffer.findMany({
      where: { entryId: { in: entryIds }, startTime: { in: startTimes } },
      select: { entryId: true, workerId: true, startTime: true },
    }),
    // Everyone already deciding on these slots -- not just the entries this run
    // matched. The ones already holding an offer are `OFFERED`, so they are not
    // in `entryIds` at all, and counting only those would let each run fan out
    // a fresh full batch for a slot that is already spoken for.
    prisma.waitlistOffer.findMany({
      where: {
        locationId: context.locationId,
        status: "PENDING",
        expiresAt: { gt: now },
        startTime: { in: startTimes },
      },
      select: { workerId: true, startTime: true },
    }),
  ]);
  const alreadyOffered = new Set(
    history.map((offer) =>
      offerHistoryKey(
        offer.entryId,
        offer.workerId,
        offer.startTime.toISOString(),
      ),
    ),
  );
  const pendingPerSlot = new Map<string, number>();
  for (const offer of live) {
    const key = `${offer.workerId}|${offer.startTime.toISOString()}`;
    pendingPerSlot.set(key, (pendingPerSlot.get(key) ?? 0) + 1);
  }

  const perSlot =
    context.settings.waitlistMode === "SEQUENTIAL"
      ? 1
      : context.settings.waitlistMaxOffersPerSlot;
  const holdsSlot = context.settings.waitlistMode === "SEQUENTIAL";
  const budget = input.maxOffers ?? perSlot * 10;

  const bySlot = new Map<string, WaitlistMatch[]>();
  for (const match of matches) {
    const key = slotKey(match.slot);
    const group = bySlot.get(key);
    if (group) group.push(match);
    else bySlot.set(key, [match]);
  }

  const dispatches: WaitlistDispatch[] = [];
  const claimedEntries = new Set<string>();

  for (const [key, group] of bySlot) {
    if (dispatches.length >= budget) break;
    const room = perSlot - (pendingPerSlot.get(key) ?? 0);
    if (room <= 0) continue;

    const slot = group[0]!.slot;
    const expiresAt = offerDeadline(new Date(slot.startTime), now, context);
    if (!expiresAt) continue;

    const queue = [...group].sort((left, right) =>
      compareQueuePosition(left.entry, right.entry),
    );
    let placed = 0;
    for (const match of queue) {
      if (placed >= room || dispatches.length >= budget) break;
      if (claimedEntries.has(match.entry.id)) continue;
      if (
        alreadyOffered.has(
          offerHistoryKey(match.entry.id, slot.workerId, slot.startTime),
        )
      ) {
        continue;
      }
      const created = await claimAndOffer({
        context,
        entryId: match.entry.id,
        slot,
        expiresAt,
        holdsSlot,
        now,
      });
      if (!created) continue;
      claimedEntries.add(match.entry.id);
      dispatches.push(created);
      placed += 1;
    }
  }

  return { offersCreated: dispatches.length, dispatches };
}

/**
 * Moves one entry out of the queue and writes its offer. The status transition
 * is the claim: if the entry is no longer `ACTIVE`, somebody else got there
 * first and nothing is written.
 */
async function claimAndOffer(input: {
  context: LocationContext;
  entryId: string;
  slot: PublicGeneratedSlot;
  expiresAt: Date;
  holdsSlot: boolean;
  now: Date;
}): Promise<WaitlistDispatch | null> {
  const { token, tokenHash } = issueWaitlistToken();
  return prisma.$transaction(async (transaction) => {
    const claimed = await transaction.waitlistEntry.updateMany({
      where: { id: input.entryId, status: "ACTIVE" },
      data: {
        status: "OFFERED",
        notifiedCount: { increment: 1 },
        lastNotifiedAt: input.now,
      },
    });
    if (claimed.count !== 1) return null;

    const offer = await transaction.waitlistOffer.create({
      data: {
        businessId: input.context.businessId,
        locationId: input.context.locationId,
        entryId: input.entryId,
        workerId: input.slot.workerId,
        startTime: new Date(input.slot.startTime),
        endTime: new Date(input.slot.endTime),
        segments: input.slot.segments as unknown as Prisma.InputJsonValue,
        totalPrice: input.slot.totalPrice,
        tokenHash,
        holdsSlot: input.holdsSlot,
        expiresAt: input.expiresAt,
        sentAt: input.now,
      },
      select: { id: true },
    });
    return {
      kind: "OFFER" as const,
      entryId: input.entryId,
      offerId: offer.id,
      token,
    };
  });
}

/**
 * Offers one specific slot to one specific entry, on purpose. This is the
 * MANUAL mode path and the "offer it to this client" button, so it works even
 * where automatic notification is switched off.
 */
export async function offerSlotToEntry(input: {
  businessId: string;
  entryId: string;
  slot: PublicGeneratedSlot;
  now?: Date;
}): Promise<WaitlistDispatch> {
  const now = input.now ?? new Date();
  const entry = await prisma.waitlistEntry.findFirst({
    where: {
      id: input.entryId,
      businessId: input.businessId,
      status: { in: ["ACTIVE", "OFFERED"] },
    },
    select: { id: true, locationId: true, status: true },
  });
  if (!entry) {
    throw new WaitlistError(
      "NOT_FOUND",
      "Prijava na listu čekanja nije nađena.",
    );
  }
  const context = await loadLocationContext(entry.locationId, input.businessId);
  if (!context) {
    throw new WaitlistError("NOT_FOUND", "Lokacija nije dostupna.");
  }
  const expiresAt = offerDeadline(new Date(input.slot.startTime), now, context);
  if (!expiresAt) {
    throw new WaitlistError(
      "INVALID_WINDOW",
      "Termin je prekasno da bi se ponudio — klijent ga više ne bi mogao potvrditi.",
    );
  }
  // Withdraw whatever this client was still deciding on, so they never hold two
  // offers at once, then put them back in the queue for the claim below.
  await withdrawOpenOffers(entry.id, now);

  const dispatch = await claimAndOffer({
    context,
    entryId: entry.id,
    slot: input.slot,
    expiresAt,
    holdsSlot: context.settings.waitlistMode === "SEQUENTIAL",
    now,
  });
  if (!dispatch) {
    throw new WaitlistError(
      "NOT_FOUND",
      "Prijava je u međuvremenu promijenila status.",
    );
  }
  return dispatch;
}

async function withdrawOpenOffers(entryId: string, now: Date) {
  await prisma.$transaction([
    prisma.waitlistOffer.updateMany({
      where: { entryId, status: "PENDING" },
      data: { status: "EXPIRED", holdsSlot: false, respondedAt: now },
    }),
    prisma.waitlistEntry.updateMany({
      where: { id: entryId, status: "OFFERED" },
      data: { status: "ACTIVE" },
    }),
  ]);
}

export type ExpiredOfferWindow = {
  locationId: string;
  businessId: string;
  /** Calendar date of the freed slot, in location time. */
  date: string;
};

/**
 * Retires offers nobody answered and puts their entries back in the queue.
 * Returns the windows that just became offerable again so the caller can move
 * straight on to the next person in line.
 */
export async function expireWaitlistOffers(input: {
  now?: Date;
  limit?: number;
}): Promise<ExpiredOfferWindow[]> {
  const now = input.now ?? new Date();
  const due = await prisma.waitlistOffer.findMany({
    where: { status: "PENDING", expiresAt: { lte: now } },
    select: {
      id: true,
      entryId: true,
      businessId: true,
      locationId: true,
      startTime: true,
      location: { select: { timezone: true } },
    },
    orderBy: { expiresAt: "asc" },
    take: input.limit ?? 200,
  });
  if (due.length === 0) return [];

  const windows = new Map<string, ExpiredOfferWindow>();
  for (const offer of due) {
    const claimed = await prisma.waitlistOffer.updateMany({
      where: { id: offer.id, status: "PENDING" },
      data: { status: "EXPIRED", holdsSlot: false, respondedAt: now },
    });
    if (claimed.count !== 1) continue;
    await prisma.waitlistEntry.updateMany({
      where: { id: offer.entryId, status: "OFFERED" },
      data: { status: "ACTIVE" },
    });
    const date = formatInTimeZone(
      offer.startTime,
      offer.location.timezone,
      "yyyy-MM-dd",
    );
    windows.set(`${offer.locationId}|${date}`, {
      locationId: offer.locationId,
      businessId: offer.businessId,
      date,
    });
  }
  return [...windows.values()];
}

/**
 * Closes requests whose window has run out. The client hears about it once,
 * which is the difference between a list that feels managed and one that feels
 * like a form that went nowhere.
 */
export async function expireWaitlistEntries(input: {
  now?: Date;
  limit?: number;
}): Promise<WaitlistDispatch[]> {
  const now = input.now ?? new Date();
  const candidates = await prisma.waitlistEntry.findMany({
    where: {
      status: { in: ["ACTIVE", "OFFERED"] },
      latestDate: { lte: new Date(now.toISOString().slice(0, 10)) },
    },
    select: {
      id: true,
      latestDate: true,
      location: { select: { timezone: true } },
    },
    take: input.limit ?? 200,
  });

  const dispatches: WaitlistDispatch[] = [];
  for (const entry of candidates) {
    // `latestDate` is a calendar date at the location, so an entry only truly
    // lapses once that day is over *there*.
    const today = locationToday(entry.location.timezone, now);
    if (calendarDateString(entry.latestDate) >= today) continue;

    const reason = "Traženo razdoblje je isteklo.";
    const closed = await prisma.$transaction(async (transaction) => {
      const result = await transaction.waitlistEntry.updateMany({
        where: { id: entry.id, status: { in: ["ACTIVE", "OFFERED"] } },
        data: { status: "EXPIRED", closedAt: now, closedReason: reason },
      });
      if (result.count !== 1) return false;
      await transaction.waitlistOffer.updateMany({
        where: { entryId: entry.id, status: "PENDING" },
        data: { status: "EXPIRED", holdsSlot: false, respondedAt: now },
      });
      return true;
    });
    if (closed) {
      dispatches.push({ kind: "CLOSED", entryId: entry.id, reason });
    }
  }
  return dispatches;
}

/** The entries a run would consider, for the "who is waiting?" counters. */
export function waitingEntriesWhere(
  locationId: string,
  date: string,
): Prisma.WaitlistEntryWhereInput {
  const day = new Date(`${date}T00:00:00.000Z`);
  return {
    locationId,
    status: { in: ["ACTIVE", "OFFERED"] },
    earliestDate: { lte: day },
    latestDate: { gte: day },
  };
}

/**
 * Every slot that would satisfy one request right now, for the "offer this
 * client a slot" and "book it for them" actions. Read-only: the same matching
 * the automatic run uses, just narrowed to a single entry.
 */
export async function findOfferableSlots(input: {
  businessId: string;
  entryId: string;
  limit?: number;
  now?: Date;
  /**
   * Check one exact start instead of listing. The listing keeps the first
   * slot per day, so a later slot that day must be asked for by name.
   */
  at?: { startTime: string; workerId: number };
}): Promise<{
  slots: PublicGeneratedSlot[];
  locationId: string;
  timezone: string;
}> {
  const now = input.now ?? new Date();
  const entry = await prisma.waitlistEntry.findFirst({
    where: { id: input.entryId, businessId: input.businessId },
    select: {
      ...WAITLIST_CANDIDATE_SELECT,
      locationId: true,
      location: { select: { timezone: true } },
    },
  });
  if (!entry) {
    throw new WaitlistError("NOT_FOUND", "Prijava nije pronađena.");
  }
  const timezone = entry.location.timezone;
  if (input.at) {
    const start = new Date(input.at.startTime);
    const time = formatInTimeZone(start, timezone, "HH:mm");
    const narrowed = narrowToFreedWindow(entry, {
      firstStart: time,
      lastStart: time,
      workerId: input.at.workerId,
    });
    const matches = narrowed
      ? await findWaitlistMatches({
          businessId: input.businessId,
          locationId: entry.locationId,
          entries: [narrowed],
          dates: [formatInTimeZone(start, timezone, "yyyy-MM-dd")],
          now,
          maxSlotLookups: 1,
        })
      : [];
    return {
      slots: matches.map((match) => match.slot),
      locationId: entry.locationId,
      timezone,
    };
  }
  const today = locationToday(timezone, now);
  const dates = windowDates(
    {
      earliestDate: calendarDateString(entry.earliestDate),
      latestDate: calendarDateString(entry.latestDate),
      daysOfWeek: entry.daysOfWeek,
      earliestTime: entry.earliestTime,
      latestTime: entry.latestTime,
    },
    today,
    30,
  );

  const matches = await findWaitlistMatches({
    businessId: input.businessId,
    locationId: entry.locationId,
    entries: [entry],
    dates,
    now,
    maxSlotLookups: 30,
  });
  return {
    slots: matches.map((match) => match.slot).slice(0, input.limit ?? 12),
    locationId: entry.locationId,
    timezone,
  };
}
