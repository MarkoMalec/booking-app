import type { AppointmentStatus, Prisma } from "@prisma/client";
import { archiveClients } from "./archive.ts";
import {
  normalizeClientEmail,
  normalizeClientPhone,
} from "./clientIdentity.ts";
import { CLIENT_NOTES_LIMIT } from "./contracts.ts";

/**
 * Merging duplicated client profiles ("Spajanje klijenata").
 *
 * One person ends up with two rows whenever they book once by phone and once by
 * e-mail, or a receptionist types the name slightly differently. A merge picks
 * one *survivor*, re-points every other profile's appointments, bookings and
 * waiting-list requests onto it, and archives what is left behind.
 *
 * Everything that decides what the merged profile will look like is a pure
 * function here, so the dialog previews exactly what the route writes.
 */

const CANCELLED_STATUSES: AppointmentStatus[] = [
  "CANCELLED_CLIENT",
  "CANCELLED_SALON",
];

export type MergeableClient = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: Date;
  /** How much history this profile carries; drives the survivor suggestion. */
  appointmentCount: number;
};

export type ContactChoice = {
  value: string;
  /** Profiles this exact value came from, so the dialog can attribute it. */
  clientIds: string[];
};

export type ContactChoices = {
  name: ContactChoice[];
  phone: ContactChoice[];
  email: ContactChoice[];
};

/**
 * Survivor first, then the rest oldest-first. Every list the dialog shows and
 * every default it computes uses this order, so "the first value" always means
 * "the survivor's, else the longest-standing profile's".
 */
export function orderedForMerge<Client extends MergeableClient>(
  clients: Client[],
  survivorId: string,
): Client[] {
  const survivor = clients.filter((client) => client.id === survivorId);
  const rest = clients
    .filter((client) => client.id !== survivorId)
    .sort(
      (left, right) =>
        left.createdAt.getTime() - right.createdAt.getTime() ||
        left.id.localeCompare(right.id),
    );
  return [...survivor, ...rest];
}

/**
 * The profile the dialog pre-selects: the one already carrying the most
 * history, because that is the one staff recognise and the one that moves the
 * fewest rows. Ties go to the longest-standing profile.
 */
export function suggestSurvivorId(clients: MergeableClient[]): string {
  const best = [...clients].sort(
    (left, right) =>
      right.appointmentCount - left.appointmentCount ||
      left.createdAt.getTime() - right.createdAt.getTime() ||
      left.id.localeCompare(right.id),
  )[0];
  return best?.id ?? "";
}

function pushChoice(
  choices: Map<string, ContactChoice>,
  key: string | null,
  value: string | null,
  clientId: string,
) {
  const trimmed = value?.trim();
  if (!key || !trimmed) return;
  const existing = choices.get(key);
  if (existing) {
    existing.clientIds.push(clientId);
    return;
  }
  choices.set(key, { value: trimmed, clientIds: [clientId] });
}

/**
 * The distinct values on offer for each contact field, in merge order.
 *
 * Values are deduplicated on the same normalized keys the rest of the app
 * matches clients by, so "+385 91 234 5678" and "0038591 234 5678" are one
 * option rather than two the admin has to choose between.
 */
export function contactChoices(
  clients: MergeableClient[],
  survivorId: string,
): ContactChoices {
  const names = new Map<string, ContactChoice>();
  const phones = new Map<string, ContactChoice>();
  const emails = new Map<string, ContactChoice>();
  for (const client of orderedForMerge(clients, survivorId)) {
    pushChoice(names, client.name.trim().toLowerCase(), client.name, client.id);
    pushChoice(
      phones,
      normalizeClientPhone(client.phone),
      client.phone,
      client.id,
    );
    pushChoice(
      emails,
      normalizeClientEmail(client.email),
      client.email,
      client.id,
    );
  }
  return {
    name: [...names.values()],
    phone: [...phones.values()],
    email: [...emails.values()],
  };
}

/**
 * Fill-the-blanks defaults: the survivor's own value wins, and where the
 * survivor has nothing the first duplicate that does fills the gap. That is the
 * whole point of merging a profile that only ever had a phone number with one
 * that only ever had an e-mail.
 */
export function suggestedContact(
  clients: MergeableClient[],
  survivorId: string,
): { name: string; phone: string; email: string } {
  const choices = contactChoices(clients, survivorId);
  return {
    name: choices.name[0]?.value ?? "",
    phone: choices.phone[0]?.value ?? "",
    email: choices.email[0]?.value ?? "",
  };
}

/**
 * The survivor's notes with each duplicate's notes appended under a heading
 * naming where they came from. Internal notes are the one thing on a duplicate
 * that exists nowhere else, so a merge that dropped them would lose data.
 */
export function mergedNotesText(
  survivor: Pick<MergeableClient, "notes">,
  losers: Pick<MergeableClient, "name" | "notes">[],
): string | null {
  const blocks: string[] = [];
  const own = survivor.notes?.trim();
  if (own) blocks.push(own);
  for (const loser of losers) {
    const notes = loser.notes?.trim();
    if (!notes) continue;
    blocks.push(`— Spojeno s profilom „${loser.name.trim()}” —\n${notes}`);
  }
  if (!blocks.length) return null;
  const merged = blocks.join("\n\n");
  return merged.length > CLIENT_NOTES_LIMIT
    ? `${merged.slice(0, CLIENT_NOTES_LIMIT - 1).trimEnd()}…`
    : merged;
}

type MergeDatabase = Pick<
  Prisma.TransactionClient,
  "client" | "appointment" | "booking" | "waitlistEntry" | "waitlistOffer"
>;

export type MergeResult = {
  appointments: number;
  bookings: number;
  waitlistEntries: number;
  archived: number;
};

/**
 * Performs the merge. Must run inside a transaction: a half-moved client is
 * worse than no merge at all.
 *
 * The write order is not incidental. Duplicates are archived -- which releases
 * their normalized phone and e-mail -- *before* the survivor is updated, so the
 * survivor can adopt a phone number one of them was holding without tripping
 * the `@@unique([businessId, normalizedPhone])` constraint.
 */
export async function mergeClients({
  database,
  businessId,
  survivorId,
  loserIds,
  moveHistory,
  contact,
  notes,
  now,
}: {
  database: MergeDatabase;
  businessId: string;
  survivorId: string;
  loserIds: string[];
  /** When false the duplicates keep their history and are only archived. */
  moveHistory: boolean;
  contact: { name: string; phone: string | null; email: string | null };
  notes: string | null;
  now: Date;
}): Promise<MergeResult> {
  const scope = { clientId: { in: loserIds }, businessId };
  const moved = moveHistory
    ? {
        appointments: (
          await database.appointment.updateMany({
            where: scope,
            data: { clientId: survivorId },
          })
        ).count,
        bookings: (
          await database.booking.updateMany({
            where: scope,
            data: { clientId: survivorId },
          })
        ).count,
        waitlistEntries: (
          await database.waitlistEntry.updateMany({
            where: scope,
            data: { clientId: survivorId },
          })
        ).count,
      }
    : { appointments: 0, bookings: 0, waitlistEntries: 0 };

  const archived = await archiveClients({
    database,
    businessId,
    clientIds: loserIds,
    now,
    reason: "Profil klijenta je spojen s drugim profilom.",
    mergedIntoId: survivorId,
  });

  await database.client.update({
    where: { id: survivorId },
    data: {
      name: contact.name,
      phone: contact.phone,
      normalizedPhone: normalizeClientPhone(contact.phone),
      email: contact.email,
      normalizedEmail: normalizeClientEmail(contact.email),
      notes,
    },
  });

  // Reminders and confirmations are sent to the copy of the contact details
  // stored on the visit, not to the client profile. A visit that is still ahead
  // of us and kept a merged-away e-mail address would go on quietly mailing the
  // wrong person, so everything the survivor now owns and has not happened yet
  // is brought in line. What already happened stays as it was booked.
  const contactCopy = {
    name: contact.name,
    ...(contact.phone ? { phone: contact.phone } : {}),
    email: contact.email,
  };
  const upcoming = {
    clientId: survivorId,
    businessId,
    startTime: { gte: now },
    status: { notIn: CANCELLED_STATUSES },
  };
  await database.appointment.updateMany({ where: upcoming, data: contactCopy });
  await database.booking.updateMany({ where: upcoming, data: contactCopy });
  await database.waitlistEntry.updateMany({
    where: {
      clientId: survivorId,
      businessId,
      status: { in: ["ACTIVE", "OFFERED"] },
    },
    data: contactCopy,
  });

  return { ...moved, archived };
}
