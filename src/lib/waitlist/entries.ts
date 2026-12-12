import { randomBytes } from "node:crypto";
import type { Prisma, WaitlistEntryStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import {
  upsertClientFromContact,
  visitContact,
} from "../clients/clientIdentity.ts";
import { hashConfirmationToken } from "../public-booking/token.ts";
import {
  WAITLIST_MAX_HORIZON_DAYS,
  WAITLIST_MAX_WINDOW_DAYS,
} from "./contracts.ts";
import { waitlistSettingsFrom, WAITLIST_SETTINGS_SELECT } from "./settings.ts";

/**
 * Creating, closing and re-opening one client's waiting-list request.
 *
 * Every entry carries its own self-service token so the "you are on the list"
 * e-mail can offer a way off it again. Tokens are stored hashed, exactly like
 * booking confirmation tokens.
 */

/** Statuses that still occupy a place in the queue. */
export const OPEN_ENTRY_STATUSES: WaitlistEntryStatus[] = ["ACTIVE", "OFFERED"];

export class WaitlistError extends Error {
  constructor(
    public readonly code:
      | "DISABLED"
      | "INVALID_WINDOW"
      | "INVALID_SERVICES"
      | "INVALID_WORKER"
      | "TOO_MANY"
      | "NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "WaitlistError";
  }
}

export function issueWaitlistToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashConfirmationToken(token) };
}

/** Today's calendar date at the location, which is what the window is in. */
export function locationToday(timezone: string, now = new Date()) {
  return formatInTimeZone(now, timezone, "yyyy-MM-dd");
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Stored as `@db.Date`; Prisma wants a Date at UTC midnight. */
function calendarDate(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

export function calendarDateString(value: Date) {
  return value.toISOString().slice(0, 10);
}

export type WaitlistEntryInput = {
  serviceIds: number[];
  workerId?: number | null;
  earliestDate: string;
  latestDate: string;
  daysOfWeek: number[];
  earliestTime?: string | null;
  latestTime?: string | null;
  name: string;
  phone?: string | null;
  email?: string | null;
  note?: string | null;
  priority?: number;
  clientId?: string | null;
};

/**
 * Clamps a requested window to what the location can honour: never in the past,
 * never further out than the horizon, never wider than one entry may claim.
 * Returns null when nothing usable is left.
 */
export function clampWindow(
  window: { earliestDate: string; latestDate: string },
  today: string,
) {
  const earliestDate =
    window.earliestDate < today ? today : window.earliestDate;
  const horizon = addDays(today, WAITLIST_MAX_HORIZON_DAYS);
  const latestDate = window.latestDate > horizon ? horizon : window.latestDate;
  if (latestDate < earliestDate) return null;
  const widest = addDays(earliestDate, WAITLIST_MAX_WINDOW_DAYS);
  return {
    earliestDate,
    latestDate: latestDate > widest ? widest : latestDate,
  };
}

async function assertBookable(
  database: Prisma.TransactionClient,
  input: {
    businessId: string;
    locationId: string;
    serviceIds: number[];
    workerId?: number | null;
  },
) {
  const enabled = await database.locationService.findMany({
    where: {
      businessId: input.businessId,
      locationId: input.locationId,
      serviceId: { in: input.serviceIds },
      enabled: true,
      service: { archivedAt: null },
    },
    select: { serviceId: true },
  });
  if (enabled.length !== new Set(input.serviceIds).size) {
    throw new WaitlistError(
      "INVALID_SERVICES",
      "Odabrana usluga nije dostupna na ovoj lokaciji.",
    );
  }
  if (!input.workerId) return;

  const qualified = await database.workerService.findMany({
    where: {
      workerId: input.workerId,
      serviceId: { in: input.serviceIds },
      worker: { businessId: input.businessId, status: "ACTIVE" },
    },
    select: { serviceId: true },
  });
  if (qualified.length !== new Set(input.serviceIds).size) {
    throw new WaitlistError(
      "INVALID_WORKER",
      "Odabrani djelatnik ne izvodi sve tražene usluge.",
    );
  }
}

export type CreatedWaitlistEntry = {
  id: string;
  token: string | null;
  /** True when an identical open request already existed. */
  existing: boolean;
};

/**
 * Adds one request to the list.
 *
 * A client who submits the same services and an overlapping window twice gets
 * their existing entry back rather than a duplicate — the booking form is
 * refreshed and resubmitted far too often for anything else to be safe.
 */
export async function createWaitlistEntry(input: {
  businessId: string;
  locationId: string;
  timezone: string;
  source: "ONLINE" | "STAFF";
  entry: WaitlistEntryInput;
  /** Public submissions must respect the location's own on/off switch. */
  requireEnabled: boolean;
  now?: Date;
}): Promise<CreatedWaitlistEntry> {
  const now = input.now ?? new Date();
  const today = locationToday(input.timezone, now);
  const window = clampWindow(input.entry, today);
  if (!window) {
    throw new WaitlistError(
      "INVALID_WINDOW",
      "Traženo razdoblje je već prošlo.",
    );
  }

  return prisma.$transaction(async (transaction) => {
    const settings = waitlistSettingsFrom(
      await transaction.locationSettings.findUnique({
        where: { locationId: input.locationId },
        select: WAITLIST_SETTINGS_SELECT,
      }),
    );
    if (input.requireEnabled && !settings.waitlistEnabled) {
      throw new WaitlistError(
        "DISABLED",
        "Lista čekanja trenutačno nije dostupna.",
      );
    }
    await assertBookable(transaction, {
      businessId: input.businessId,
      locationId: input.locationId,
      serviceIds: input.entry.serviceIds,
      workerId: input.entry.workerId,
    });

    const client = input.entry.clientId
      ? await transaction.client.findFirst({
          where: {
            id: input.entry.clientId,
            businessId: input.businessId,
            deletedAt: null,
          },
        })
      : await upsertClientFromContact({
          database: transaction,
          businessId: input.businessId,
          name: input.entry.name,
          phone: input.entry.phone,
          email: input.entry.email,
        });

    const serviceIds = [...input.entry.serviceIds];
    if (client) {
      const open = await transaction.waitlistEntry.findMany({
        where: {
          businessId: input.businessId,
          locationId: input.locationId,
          clientId: client.id,
          status: { in: OPEN_ENTRY_STATUSES },
        },
        select: {
          id: true,
          serviceIds: true,
          earliestDate: true,
          latestDate: true,
        },
        orderBy: { createdAt: "asc" },
      });
      const duplicate = open.find(
        (candidate) =>
          candidate.serviceIds.join(",") === serviceIds.join(",") &&
          calendarDateString(candidate.earliestDate) <= window.latestDate &&
          calendarDateString(candidate.latestDate) >= window.earliestDate,
      );
      if (duplicate) return { id: duplicate.id, token: null, existing: true };
      if (open.length >= settings.waitlistMaxPerClient) {
        throw new WaitlistError(
          "TOO_MANY",
          `Već imate ${open.length} aktivne prijave na listu čekanja na ovoj lokaciji.`,
        );
      }
    }

    const { token, tokenHash } = issueWaitlistToken();
    const created = await transaction.waitlistEntry.create({
      data: {
        businessId: input.businessId,
        locationId: input.locationId,
        clientId: client?.id ?? null,
        // Staff picking a profile book under it; a typed contact keeps what was typed.
        ...(input.entry.clientId
          ? visitContact(client, input.entry)
          : visitContact(input.entry, client)),
        note: input.entry.note?.length ? input.entry.note : null,
        serviceIds,
        workerId: input.entry.workerId ?? null,
        earliestDate: calendarDate(window.earliestDate),
        latestDate: calendarDate(window.latestDate),
        daysOfWeek: [...new Set(input.entry.daysOfWeek)].sort(),
        earliestTime: input.entry.earliestTime ?? null,
        latestTime: input.entry.latestTime ?? null,
        source: input.source,
        priority: input.entry.priority ?? 0,
        manageTokenHash: tokenHash,
      },
      select: { id: true },
    });
    return { id: created.id, token, existing: false };
  });
}

/**
 * Closes an entry and withdraws whatever it still had open.
 *
 * Returns false when the entry was already closed, so callers never send a
 * second "your request is closed" e-mail for the same entry.
 */
export async function closeWaitlistEntry(input: {
  entryId: string;
  businessId?: string;
  status: Extract<WaitlistEntryStatus, "CANCELLED" | "EXPIRED">;
  reason: string;
  now?: Date;
}): Promise<boolean> {
  const now = input.now ?? new Date();
  return prisma.$transaction(async (transaction) => {
    const closed = await transaction.waitlistEntry.updateMany({
      where: {
        id: input.entryId,
        ...(input.businessId ? { businessId: input.businessId } : {}),
        status: { in: OPEN_ENTRY_STATUSES },
      },
      data: {
        status: input.status,
        closedAt: now,
        closedReason: input.reason,
      },
    });
    if (closed.count !== 1) return false;
    await transaction.waitlistOffer.updateMany({
      where: { entryId: input.entryId, status: "PENDING" },
      data: { status: "EXPIRED", holdsSlot: false, respondedAt: now },
    });
    return true;
  });
}

/** Resolves an entry from its self-service token. */
export async function findEntryByToken(token: string) {
  return prisma.waitlistEntry.findUnique({
    where: { manageTokenHash: hashConfirmationToken(token) },
    select: {
      id: true,
      businessId: true,
      locationId: true,
      status: true,
      name: true,
      serviceIds: true,
      workerId: true,
      earliestDate: true,
      latestDate: true,
      daysOfWeek: true,
      earliestTime: true,
      latestTime: true,
      note: true,
      createdAt: true,
      closedReason: true,
      worker: { select: { user: { select: { name: true } } } },
      location: {
        select: { slug: true, name: true, timezone: true },
      },
      business: {
        select: { slug: true, settings: { select: { businessName: true } } },
      },
    },
  });
}
