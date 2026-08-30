import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { archiveClients } from "~/lib/clients/archive";
import { clientBulkDeleteSchema } from "~/lib/clients/contracts";
import { getDashboardApiContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

/**
 * Archives several client profiles in one go, on the same owner-only terms as
 * deleting one from its profile page. Appointment history is deliberately left
 * behind: it is the salon's business record, not the client's.
 */
export async function POST(request: NextRequest) {
  const dashboard = await getDashboardApiContext();
  if (!dashboard) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const blocked = await subscriptionWriteBlock(dashboard);
  if (blocked) return blocked;
  if (dashboard.actor.businessRole !== "OWNER") {
    return NextResponse.json(
      { error: "Samo vlasnik može arhivirati klijente." },
      { status: 403 },
    );
  }

  try {
    const parsed = clientBulkDeleteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Odabir klijenata nije ispravan." },
        { status: 400 },
      );
    }
    const now = new Date();
    const archived = await prisma.$transaction((transaction) =>
      archiveClients({
        database: transaction,
        businessId: dashboard.business.id,
        clientIds: parsed.data.clientIds,
        now,
        reason: "Klijent je arhiviran.",
      }),
    );
    if (!archived) {
      return NextResponse.json(
        { error: "Nijedan od odabranih klijenata više ne postoji." },
        { status: 404 },
      );
    }
    return NextResponse.json({ archived });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Neispravan zahtjev." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Brisanje klijenata nije uspjelo." },
      { status: 500 },
    );
  }
}
