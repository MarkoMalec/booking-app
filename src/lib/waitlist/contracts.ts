import { z } from "zod";
import type { PublicBookingAppearanceDto } from "../public-booking/contracts.ts";

/**
 * Waiting-list contracts.
 *
 * A waiting-list request is a *window*, never a fixed time: a date range, an
 * optional set of weekdays and an optional bound on when the appointment may
 * start. Everything that decides whether a freed slot belongs to a client lives
 * here as a pure predicate, so the matching engine and the tests share one
 * definition of "this slot fits this request".
 */

/** How far ahead a client may ask to be waited for. */
export const WAITLIST_MAX_HORIZON_DAYS = 90;
/** Longest window one request may span, so one entry cannot claim everything. */
export const WAITLIST_MAX_WINDOW_DAYS = 45;
export const WAITLIST_MAX_SERVICES = 6;

export const WAITLIST_MODES = ["ALL_AT_ONCE", "SEQUENTIAL", "MANUAL"] as const;
export type WaitlistMode = (typeof WAITLIST_MODES)[number];

export const WAITLIST_ENTRY_STATUSES = [
  "ACTIVE",
  "OFFERED",
  "BOOKED",
  "EXPIRED",
  "CANCELLED",
] as const;
export type WaitlistEntryStatus = (typeof WAITLIST_ENTRY_STATUSES)[number];

export const WAITLIST_OFFER_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
  "EXPIRED",
  "SUPERSEDED",
] as const;
export type WaitlistOfferStatus = (typeof WAITLIST_OFFER_STATUSES)[number];

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Datum nije ispravan.");
const clockTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Vrijeme nije ispravno.");

const serviceIdsSchema = z
  .array(z.coerce.number().int().positive())
  .min(1)
  .max(WAITLIST_MAX_SERVICES)
  .refine((values) => new Set(values).size === values.length, {
    message: "Ista usluga ne može biti odabrana dvaput.",
  });

/** The window half of a request, shared by the public form and staff entry. */
export const waitlistWindowShape = {
  serviceIds: serviceIdsSchema,
  /** Omitted or null means "any available employee". */
  workerId: z.coerce.number().int().positive().nullable().optional(),
  earliestDate: isoDate,
  latestDate: isoDate,
  /** Local weekdays (0 = Sunday). Empty means every day in the range. */
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).max(7).default([]),
  earliestTime: clockTime.nullable().optional(),
  latestTime: clockTime.nullable().optional(),
};

function refineWindow(
  value: {
    earliestDate: string;
    latestDate: string;
    earliestTime?: string | null;
    latestTime?: string | null;
    daysOfWeek: number[];
  },
  context: z.RefinementCtx,
) {
  if (value.latestDate < value.earliestDate) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Zadnji dan ne može biti prije prvog.",
      path: ["latestDate"],
    });
  }
  if (
    value.earliestTime &&
    value.latestTime &&
    value.latestTime < value.earliestTime
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Kraj razdoblja ne može biti prije početka.",
      path: ["latestTime"],
    });
  }
  if (new Set(value.daysOfWeek).size !== value.daysOfWeek.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Dan u tjednu je naveden dvaput.",
      path: ["daysOfWeek"],
    });
  }
}

/** What a client submits from the public booking form. */
export const publicWaitlistRequestSchema = z
  .object({
    ...waitlistWindowShape,
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(5).max(30),
    // Required, unlike on a booking: the waiting list has no other way to
    // reach the client, and an entry nobody can be told about is dead weight
    // in the queue.
    email: z.string().trim().email("Unesite ispravnu e-mail adresu.").max(254),
    note: z.string().trim().max(200).optional().default(""),
  })
  .strict()
  .superRefine(refineWindow);

export type PublicWaitlistRequest = z.infer<typeof publicWaitlistRequestSchema>;

/** What staff submit when they take a request over the phone. */
export const staffWaitlistEntrySchema = z
  .object({
    ...waitlistWindowShape,
    locationId: z.string().cuid().optional(),
    clientId: z.string().cuid().nullable().optional(),
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().max(30).optional().default(""),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    note: z.string().trim().max(200).optional().default(""),
    priority: z.number().int().min(0).max(100).optional().default(0),
  })
  .strict()
  .superRefine(refineWindow);

export const waitlistEntryUpdateSchema = z
  .object({
    priority: z.number().int().min(0).max(100).optional(),
    note: z.string().trim().max(200).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nema promjena za spremanje.",
  });

export const waitlistOfferResponseSchema = z
  .object({ action: z.enum(["ACCEPT", "DECLINE"]) })
  .strict();

export const waitlistTokenSchema = z
  .string()
  .min(32)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

/** Slot the offer describes, in the shape the booking engine hands back. */
export type WaitlistOfferSegment = {
  serviceId: number;
  workerId: number;
  startTime: string;
  endTime: string;
  duration: number;
  price: number;
};

// Not `.strict()`: this reads back our own stored JSON, which is a whole
// `PublicGeneratedSegment` (time zone included) and may gain fields later. What
// matters is that the six the booking engine needs are present and typed.
const offerSegmentSchema = z.object({
  serviceId: z.number().int().positive(),
  workerId: z.number().int().positive(),
  startTime: z.string(),
  endTime: z.string(),
  duration: z.number(),
  price: z.number(),
});

/** `WaitlistOffer.segments` is Json; this is the only way it is read back. */
export function parseOfferSegments(value: unknown): WaitlistOfferSegment[] {
  const parsed = z.array(offerSegmentSchema).min(1).safeParse(value);
  return parsed.success ? parsed.data : [];
}

export type PublicWaitlistOfferDto = {
  version: "v1";
  business: {
    slug: string;
    name: string;
    timezone: string;
    currency: string;
    contactPhone: string | null;
    location: { slug: string; name: string; address: string | null };
    appearance: PublicBookingAppearanceDto;
  };
  offer: {
    status: WaitlistOfferStatus;
    startTime: string;
    endTime: string;
    expiresAt: string;
    /** Live at read time: a pending offer past its deadline is not claimable. */
    claimable: boolean;
    totalPrice: number | null;
    segments: Array<{
      serviceId: number;
      name: string;
      workerName: string;
      startTime: string;
      endTime: string;
      price: number | null;
    }>;
  };
  entry: { name: string; status: WaitlistEntryStatus };
};

export type PublicWaitlistEntryDto = {
  version: "v1";
  business: {
    slug: string;
    name: string;
    timezone: string;
    location: { slug: string; name: string };
    appearance: PublicBookingAppearanceDto;
  };
  entry: {
    status: WaitlistEntryStatus;
    name: string;
    services: string[];
    workerName: string | null;
    earliestDate: string;
    latestDate: string;
    daysOfWeek: number[];
    earliestTime: string | null;
    latestTime: string | null;
    note: string | null;
    createdAt: string;
    closedReason: string | null;
  };
};

/* ------------------------------------------------------------------ *
 * Matching predicates. Pure, so the engine and the tests agree.
 * ------------------------------------------------------------------ */

export type WaitlistWindow = {
  earliestDate: string;
  latestDate: string;
  daysOfWeek: number[];
  earliestTime: string | null;
  latestTime: string | null;
};

/** Weekday (0 = Sunday) of a `yyyy-MM-dd` calendar date, time zone free. */
export function weekdayOfDate(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

/** Could this request ever be filled on this calendar day? */
export function windowCoversDate(
  window: WaitlistWindow,
  date: string,
): boolean {
  if (date < window.earliestDate || date > window.latestDate) return false;
  if (window.daysOfWeek.length === 0) return true;
  return window.daysOfWeek.includes(weekdayOfDate(date));
}

/** Does a slot starting at this local `HH:mm` fall inside the request? */
export function windowCoversTime(
  window: WaitlistWindow,
  localStartTime: string,
): boolean {
  if (window.earliestTime && localStartTime < window.earliestTime) return false;
  if (window.latestTime && localStartTime > window.latestTime) return false;
  return true;
}

/** The days a request still cares about, from `from` onwards. */
export function windowDates(
  window: WaitlistWindow,
  from: string,
  limit = WAITLIST_MAX_WINDOW_DAYS,
): string[] {
  const start = window.earliestDate > from ? window.earliestDate : from;
  const dates: string[] = [];
  const cursor = new Date(`${start}T00:00:00.000Z`);
  const end = new Date(`${window.latestDate}T00:00:00.000Z`);
  while (cursor <= end && dates.length < limit) {
    const date = cursor.toISOString().slice(0, 10);
    if (windowCoversDate(window, date)) dates.push(date);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
