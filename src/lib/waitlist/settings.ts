import { z } from "zod";
import {
  WAITLIST_MODES,
  type WaitlistEntryStatus,
  type WaitlistMode,
  type WaitlistOfferStatus,
} from "./contracts.ts";

/**
 * Per-location waiting-list configuration, stored on `LocationSettings`.
 *
 * The response window doubles as the hold: in SEQUENTIAL mode an offer keeps
 * the slot out of public availability for exactly as long as the client has to
 * answer, so "you have 30 minutes" is a promise the system can actually keep.
 */

export const MIN_WAITLIST_RESPONSE_MINUTES = 5;
export const MAX_WAITLIST_RESPONSE_MINUTES = 24 * 60;

export const waitlistSettingsSchema = z
  .object({
    waitlistEnabled: z.boolean(),
    waitlistMode: z.enum(WAITLIST_MODES),
    waitlistResponseMinutes: z
      .number()
      .int()
      .min(MIN_WAITLIST_RESPONSE_MINUTES)
      .max(MAX_WAITLIST_RESPONSE_MINUTES),
    waitlistMaxOffersPerSlot: z.number().int().min(1).max(50),
    waitlistMaxPerClient: z.number().int().min(1).max(20),
  })
  .strict();

export type WaitlistSettings = z.infer<typeof waitlistSettingsSchema>;

export const DEFAULT_WAITLIST_SETTINGS: WaitlistSettings = {
  waitlistEnabled: false,
  waitlistMode: "ALL_AT_ONCE",
  waitlistResponseMinutes: 30,
  waitlistMaxOffersPerSlot: 5,
  waitlistMaxPerClient: 3,
};

const WAITLIST_SETTING_KEYS = Object.keys(
  DEFAULT_WAITLIST_SETTINGS,
) as Array<keyof WaitlistSettings>;

/**
 * Reads the waiting-list configuration out of whatever the caller happened to
 * select.
 *
 * Callers routinely hand over a whole `LocationSettings` row — booking horizon,
 * ids, timestamps and all — so the five keys are picked out rather than
 * spread in. The schema is `.strict()`, and spreading the row past it fails the
 * parse and silently falls back to "waiting list off", which is exactly the
 * kind of failure nobody notices until a salon reports that nothing happens.
 */
export function waitlistSettingsFrom(
  settings: Partial<WaitlistSettings> | Record<string, unknown> | null | undefined,
): WaitlistSettings {
  const source = (settings ?? {}) as Record<string, unknown>;
  const picked = Object.fromEntries(
    WAITLIST_SETTING_KEYS.filter((key) => source[key] != null).map((key) => [
      key,
      source[key],
    ]),
  );
  const parsed = waitlistSettingsSchema.safeParse({
    ...DEFAULT_WAITLIST_SETTINGS,
    ...picked,
  });
  return parsed.success ? parsed.data : DEFAULT_WAITLIST_SETTINGS;
}

/** Columns every waiting-list caller needs off `LocationSettings`. */
export const WAITLIST_SETTINGS_SELECT = {
  waitlistEnabled: true,
  waitlistMode: true,
  waitlistResponseMinutes: true,
  waitlistMaxOffersPerSlot: true,
  waitlistMaxPerClient: true,
} as const;

export const WAITLIST_MODE_LABELS: Record<
  WaitlistMode,
  { name: string; description: string }
> = {
  ALL_AT_ONCE: {
    name: "Svi odjednom",
    description:
      "Čim se termin oslobodi, obavijest ide svima kojima odgovara. Termin dobiva onaj tko prvi potvrdi — najbrži način da se rupa popuni.",
  },
  SEQUENTIAL: {
    name: "Redom",
    description:
      "Obavijest ide prvom klijentu u redu i termin mu se čuva do isteka roka za odgovor. Ako ne odgovori, automatski ide sljedećem — pravednije prema onima koji čekaju najdulje.",
  },
  MANUAL: {
    name: "Ručno",
    description:
      "Ništa se ne šalje samo. Vidite tko čeka i sami odlučujete kome ćete i kada ponuditi oslobođeni termin.",
  },
};

export const WAITLIST_ENTRY_STATUS_LABELS: Record<WaitlistEntryStatus, string> =
  {
    ACTIVE: "Na čekanju",
    OFFERED: "Obaviješten",
    BOOKED: "Rezerviran",
    EXPIRED: "Isteklo",
    CANCELLED: "Otkazan",
  };

export const WAITLIST_OFFER_STATUS_LABELS: Record<WaitlistOfferStatus, string> =
  {
    PENDING: "Čeka odgovor",
    ACCEPTED: "Prihvaćeno",
    DECLINED: "Odbijeno",
    EXPIRED: "Isteklo",
    SUPERSEDED: "Termin je preuzet",
  };

/** Human label for the response window, e.g. "30 minuta". */
export function responseWindowLabel(minutes: number) {
  if (minutes < 60) return `${minutes} minuta`;
  const hours = minutes / 60;
  if (!Number.isInteger(hours)) return `${minutes} minuta`;
  if (hours === 1) return "1 sat";
  return `${hours} ${hours < 5 ? "sata" : "sati"}`;
}
