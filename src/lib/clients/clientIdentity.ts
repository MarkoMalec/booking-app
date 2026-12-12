import type { Prisma } from "@prisma/client";

type ClientDatabase = Pick<Prisma.TransactionClient, "client">;

export class ClientIdentityConflictError extends Error {
  constructor() {
    super("Phone and email belong to different client profiles.");
    this.name = "ClientIdentityConflictError";
  }
}

export function normalizeClientPhone(value?: string | null): string | null {
  const normalized = value?.replace(/[^0-9]/g, "") ?? "";
  return normalized.length ? normalized : null;
}

export function normalizeClientEmail(value?: string | null): string | null {
  const normalized = value?.trim().toLowerCase() ?? "";
  return normalized.length ? normalized : null;
}

function contactValue(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed?.length ? trimmed : null;
}

type Contact = {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
};

/** The contact a visit is stored under: `primary` wins, `fallback` fills gaps. */
export function visitContact(
  primary?: Contact | null,
  fallback?: Contact | null,
) {
  return {
    name: contactValue(primary?.name) ?? contactValue(fallback?.name) ?? "",
    phone: contactValue(primary?.phone) ?? contactValue(fallback?.phone) ?? "",
    email: contactValue(primary?.email) ?? contactValue(fallback?.email),
  };
}

export async function upsertClientFromContact({
  database,
  businessId,
  name,
  phone,
  email,
}: {
  database: ClientDatabase;
  businessId: string;
  name: string;
  phone?: string | null;
  email?: string | null;
}) {
  const normalizedPhone = normalizeClientPhone(phone);
  const normalizedEmail = normalizeClientEmail(email);
  if (!normalizedPhone && !normalizedEmail) return null;

  const matches = await database.client.findMany({
    where: {
      businessId,
      deletedAt: null,
      OR: [
        ...(normalizedPhone ? [{ normalizedPhone }] : []),
        ...(normalizedEmail ? [{ normalizedEmail }] : []),
      ],
    },
    take: 2,
  });
  if (matches.length > 1) throw new ClientIdentityConflictError();

  // A returning contact never rewrites the profile: name and contact details
  // there are the salon's, and what this visit was booked under lives on the
  // visit itself. It only fills a gap, e.g. an email the profile lacked.
  const match = matches[0];
  if (match) {
    const fill = {
      ...(normalizedPhone && !match.normalizedPhone
        ? { phone: contactValue(phone), normalizedPhone }
        : {}),
      ...(normalizedEmail && !match.normalizedEmail
        ? { email: contactValue(email), normalizedEmail }
        : {}),
    };
    return Object.keys(fill).length
      ? database.client.update({ where: { id: match.id }, data: fill })
      : match;
  }
  return database.client.create({
    data: {
      businessId,
      name,
      phone: contactValue(phone),
      normalizedPhone,
      email: contactValue(email),
      normalizedEmail,
    },
  });
}
