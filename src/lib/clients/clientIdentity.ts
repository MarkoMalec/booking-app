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
    select: { id: true },
    take: 2,
  });
  if (matches.length > 1) throw new ClientIdentityConflictError();

  const data = {
    name,
    ...(normalizedPhone ? { phone: contactValue(phone), normalizedPhone } : {}),
    ...(normalizedEmail ? { email: contactValue(email), normalizedEmail } : {}),
  };
  if (matches[0]) {
    return database.client.update({ where: { id: matches[0].id }, data });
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
