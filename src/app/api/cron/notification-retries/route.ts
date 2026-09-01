import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { env } from "~/env";
import { runDueNotificationRetries } from "~/lib/notifications/retry";

/**
 * Sends recorded failures again, on a short interval so a provider hiccup at
 * 01:00 is usually repaired before anyone opens the dashboard:
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/notification-retries
 *
 * Whatever is still failing after the backoff runs out stays in the table for
 * staff to deal with by hand.
 */

const MAX_PER_RUN = 50;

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

  const result = await runDueNotificationRetries(MAX_PER_RUN);

  return NextResponse.json({ checkedAt: new Date().toISOString(), ...result });
}

export const dynamic = "force-dynamic";
