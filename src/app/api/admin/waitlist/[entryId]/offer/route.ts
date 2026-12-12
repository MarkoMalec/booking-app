import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { authorizeWaitlistEntry } from "~/lib/waitlist/adminAccess";
import { sendWaitlistDispatches } from "~/lib/waitlist/dispatch";
import { findOfferableSlots, offerSlotToEntry } from "~/lib/waitlist/engine";
import { WaitlistError } from "~/lib/waitlist/entries";

/**
 * "Offer this client that slot." The MANUAL-mode path, and the override staff
 * reach for in the other modes when they want a specific person to get it.
 */

type RouteContext = { params: Promise<{ entryId: string }> };

const requestSchema = z
  .object({
    startTime: z.string().datetime({ offset: true }),
    workerId: z.number().int().positive(),
  })
  .strict();

export async function POST(request: NextRequest, context: RouteContext) {
  const { entryId } = await context.params;
  const authorized = await authorizeWaitlistEntry(entryId);
  if (!authorized.ok) return authorized.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Odabrani termin nije ispravan." },
      { status: 400 },
    );
  }
  if (!authorized.entry.email) {
    return NextResponse.json(
      {
        error:
          "Klijent nema e-mail adresu, pa mu ponudu ne možemo poslati. Rezervirajte termin izravno ili nazovite klijenta.",
      },
      { status: 409 },
    );
  }

  const businessId = authorized.access.context.business.id;
  try {
    // Re-resolved, never trusted from the client: the slot must still be
    // bookable for this exact request at the moment it is offered.
    const { slots } = await findOfferableSlots({
      businessId,
      entryId,
      at: parsed.data,
    });
    const slot = slots.find(
      (candidate) =>
        new Date(candidate.startTime).getTime() ===
          new Date(parsed.data.startTime).getTime() &&
        candidate.workerId === parsed.data.workerId,
    );
    if (!slot) {
      return NextResponse.json(
        { error: "Taj termin više nije slobodan za ovaj zahtjev." },
        { status: 409 },
      );
    }

    const dispatch = await offerSlotToEntry({ businessId, entryId, slot });
    after(() => sendWaitlistDispatches([dispatch]));
    return NextResponse.json({
      entryId,
      offerId: dispatch.kind === "OFFER" ? dispatch.offerId : null,
      startTime: slot.startTime,
    });
  } catch (error) {
    if (error instanceof WaitlistError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.code === "NOT_FOUND" ? 404 : 409 },
      );
    }
    return NextResponse.json(
      { error: "Ponudu nije moguće poslati." },
      { status: 500 },
    );
  }
}
