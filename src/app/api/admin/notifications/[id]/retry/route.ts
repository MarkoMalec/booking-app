import { NextResponse } from "next/server";
import { z } from "zod";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import { notificationLocationIds } from "~/lib/notifications/access";
import { retryNotificationFailure } from "~/lib/notifications/retry";

/** Staff pressing "Ponovi" on a notification that never reached the client. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.string().cuid().safeParse(id).success) {
    return NextResponse.json({ error: "Neispravan zapis." }, { status: 400 });
  }

  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;

  const locationIds = notificationLocationIds(context);
  if (locationIds.length === 0) {
    return NextResponse.json(
      { error: "Nemate ovlasti za obavijesti." },
      { status: 403 },
    );
  }

  const result = await retryNotificationFailure(
    id,
    context.business.id,
    locationIds,
  );
  if (!result) {
    return NextResponse.json(
      { error: "Zapis nije pronađen." },
      { status: 404 },
    );
  }

  switch (result.status) {
    case "SENT":
      return NextResponse.json({ sent: true });
    case "OBSOLETE":
      return NextResponse.json({ sent: false, obsolete: true });
    case "UNSUPPORTED":
      return NextResponse.json(
        {
          error:
            "Ovu obavijest nije moguće poslati ponovno automatski. Pošaljite je ručno.",
        },
        { status: 409 },
      );
    default:
      return NextResponse.json(
        { error: result.error ?? "Slanje e-maila nije uspjelo." },
        { status: 502 },
      );
  }
}
