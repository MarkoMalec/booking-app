import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { env } from "~/env";
import { sendWaitlistDispatches } from "~/lib/waitlist/dispatch";
import {
  expireWaitlistEntries,
  expireWaitlistOffers,
  runWaitlist,
} from "~/lib/waitlist/engine";
import { sweepWaitlist } from "~/lib/waitlist/triggers";

/**
 * Waiting-list sweep. Run it every few minutes:
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/waitlist
 *
 * Three jobs, in order, because each feeds the next:
 *
 *  1. Retire offers nobody answered. In SEQUENTIAL mode this is what moves the
 *     slot on to the next person, so the cadence of this route *is* the
 *     accuracy of the response deadline staff configured.
 *  2. Re-run the list for the days those offers just freed again, plus the
 *     catch-all sweep for availability that changed without a cancellation.
 *  3. Close requests whose period has run out and tell the client once.
 *
 * Every step is idempotent and claim-based, so overlapping runs are safe.
 */

export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 },
    );
  }
  if (
    request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}` &&
    request.nextUrl.searchParams.get("secret") !== env.CRON_SECRET
  ) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const reopened = await expireWaitlistOffers({ now });

  let offersCreated = 0;
  for (const window of reopened) {
    const result = await runWaitlist({
      locationId: window.locationId,
      businessId: window.businessId,
      dates: [window.date],
      now,
    });
    if (result.dispatches.length === 0) continue;
    await sendWaitlistDispatches(result.dispatches);
    offersCreated += result.offersCreated;
  }

  const swept = await sweepWaitlist({ now });
  const closed = await expireWaitlistEntries({ now });
  await sendWaitlistDispatches(closed);

  return NextResponse.json({
    checkedAt: now.toISOString(),
    offersExpired: reopened.length,
    offersCreated: offersCreated + swept.offersCreated,
    locationsSwept: swept.locations,
    entriesClosed: closed.length,
  });
}

export const dynamic = "force-dynamic";
