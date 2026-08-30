import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  reportNotification,
  sendWaitlistClosedNotification,
} from "~/lib/email/notifications";
import { prisma } from "~/lib/prisma";
import { authorizeWaitlistEntry } from "~/lib/waitlist/adminAccess";
import { waitlistEntryUpdateSchema } from "~/lib/waitlist/contracts";
import { closeWaitlistEntry } from "~/lib/waitlist/entries";

type RouteContext = { params: Promise<{ entryId: string }> };

const cancelQuerySchema = z.object({
  reason: z.string().trim().max(200).optional(),
  notifyClient: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value !== "false"),
});

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { entryId } = await context.params;
  const authorized = await authorizeWaitlistEntry(entryId);
  if (!authorized.ok) return authorized.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = waitlistEntryUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Podaci nisu ispravni.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = await prisma.waitlistEntry.update({
    where: { id: entryId },
    data: {
      ...(parsed.data.priority === undefined
        ? {}
        : { priority: parsed.data.priority }),
      ...(parsed.data.note === undefined ? {} : { note: parsed.data.note }),
    },
    select: { id: true, priority: true, note: true },
  });
  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { entryId } = await context.params;
  const authorized = await authorizeWaitlistEntry(entryId);
  if (!authorized.ok) return authorized.response;

  const query = cancelQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const reason =
    (query.success && query.data.reason?.length ? query.data.reason : null) ??
    "Salon je uklonio prijavu s liste čekanja.";
  const notifyClient = query.success ? query.data.notifyClient : true;

  const closed = await closeWaitlistEntry({
    entryId,
    businessId: authorized.access.context.business.id,
    status: "CANCELLED",
    reason,
  });
  if (!closed) {
    return NextResponse.json(
      { error: "Prijava je već zatvorena." },
      { status: 409 },
    );
  }
  if (notifyClient) {
    after(() =>
      reportNotification(
        "waitlist closed",
        sendWaitlistClosedNotification(entryId, reason),
      ),
    );
  }
  return NextResponse.json({ id: entryId, status: "CANCELLED" });
}
