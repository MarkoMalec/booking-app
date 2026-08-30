import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  clientIdListSchema,
  clientMergeSchema,
} from "~/lib/clients/contracts";
import { mergeClients, suggestSurvivorId } from "~/lib/clients/merge";
import { loadMergeCandidates } from "~/lib/clients/mergePreview";
import { getDashboardApiContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

/**
 * Merging duplicated client profiles.
 *
 * `GET` previews what a merge would move, `POST` performs it. Both are gated on
 * ownership for the same reason single-client deletion is: a merge archives
 * profiles, and letting it through a weaker gate would be a way around that
 * rule rather than a separate capability.
 */

type Access =
  | { ok: true; businessId: string }
  | { ok: false; response: NextResponse };

async function requireMergeAccess(write: boolean): Promise<Access> {
  const dashboard = await getDashboardApiContext();
  if (!dashboard) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (write) {
    const blocked = await subscriptionWriteBlock(dashboard);
    if (blocked) return { ok: false, response: blocked };
  }
  const permitted = hasPermission(
    dashboard.actor,
    write ? PERMISSIONS.CLIENTS_MANAGE : PERMISSIONS.CLIENTS_VIEW,
    {
      businessId: dashboard.business.id,
      locationId: dashboard.activeLocation?.id,
    },
  );
  if (!permitted || dashboard.actor.businessRole !== "OWNER") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Samo vlasnik može spajati klijente." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, businessId: dashboard.business.id };
}

function notFoundResponse() {
  return NextResponse.json(
    { error: "Jedan ili više odabranih klijenata više ne postoji." },
    { status: 404 },
  );
}

export async function GET(request: NextRequest) {
  const access = await requireMergeAccess(false);
  if (!access.ok) return access.response;

  const parsed = clientIdListSchema.safeParse(
    request.nextUrl.searchParams.get("ids") ?? "",
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Odaberite barem dva klijenta za spajanje." },
      { status: 400 },
    );
  }
  const requested = [...new Set(parsed.data)];
  const [candidates, settings] = await Promise.all([
    loadMergeCandidates(access.businessId, requested),
    prisma.businessSettings.findUnique({
      where: { businessId: access.businessId },
      select: { currency: true },
    }),
  ]);
  if (candidates.length !== requested.length) return notFoundResponse();

  return NextResponse.json({
    currency: settings?.currency ?? "EUR",
    suggestedSurvivorId: suggestSurvivorId(candidates),
    clients: candidates.map((candidate) => ({
      ...candidate,
      createdAt: candidate.createdAt.toISOString(),
      lastVisit: candidate.lastVisit?.toISOString() ?? null,
    })),
  });
}

export async function POST(request: NextRequest) {
  const access = await requireMergeAccess(true);
  if (!access.ok) return access.response;

  try {
    const parsed = clientMergeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Postavke spajanja nisu ispravne.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }
    const { survivorId, clientIds, moveHistory } = parsed.data;
    const live = await prisma.client.count({
      where: {
        id: { in: clientIds },
        businessId: access.businessId,
        deletedAt: null,
      },
    });
    if (live !== clientIds.length) return notFoundResponse();

    const result = await prisma.$transaction((transaction) =>
      mergeClients({
        database: transaction,
        businessId: access.businessId,
        survivorId,
        loserIds: clientIds.filter((id) => id !== survivorId),
        moveHistory,
        contact: {
          name: parsed.data.name,
          phone: parsed.data.phone.length ? parsed.data.phone : null,
          email: parsed.data.email?.length ? parsed.data.email : null,
        },
        notes: parsed.data.notes.length ? parsed.data.notes : null,
        now: new Date(),
      }),
    );
    return NextResponse.json({ survivorId, ...result });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Neispravan zahtjev." },
        { status: 400 },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "Odabrani telefon ili e-mail već koristi neki drugi klijent. Uredite podatke i pokušajte ponovno.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Spajanje klijenata nije uspjelo." },
      { status: 500 },
    );
  }
}
