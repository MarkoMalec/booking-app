import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { archiveClients } from "~/lib/clients/archive";
import { getDashboardApiContext } from "~/lib/location/context";
import {
  normalizeClientEmail,
  normalizeClientPhone,
} from "~/lib/clients/clientIdentity";
import { prisma } from "~/lib/prisma";
import { clientSchema } from "~/lib/scheduling/contracts";

type Context = { params: Promise<{ clientId: string }> };

function duplicateResponse() {
  return NextResponse.json(
    { error: "Klijent s ovim telefonom ili e-mail adresom već postoji." },
    { status: 409 },
  );
}

export async function PATCH(request: NextRequest, context: Context) {
  const dashboard = await getDashboardApiContext();
  if (!dashboard) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(dashboard);
  if (subscriptionBlock) return subscriptionBlock;
  if (
    !hasPermission(dashboard.actor, PERMISSIONS.CLIENTS_MANAGE, {
      businessId: dashboard.business.id,
      locationId: dashboard.activeLocation?.id,
    })
  ) {
    return NextResponse.json(
      { error: "Nemate pravo uređivati klijente." },
      { status: 403 },
    );
  }
  const clientId = (await context.params).clientId;

  try {
    const parsed = clientSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Podaci klijenta nisu ispravni.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }
    const existing = await prisma.client.count({
      where: {
        id: clientId,
        businessId: dashboard.business.id,
        deletedAt: null,
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Klijent nije pronađen." },
        { status: 404 },
      );
    }

    const client = await prisma.client.update({
      where: { id: clientId },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone.length ? parsed.data.phone : null,
        normalizedPhone: normalizeClientPhone(parsed.data.phone),
        email: parsed.data.email?.length ? parsed.data.email : null,
        normalizedEmail: normalizeClientEmail(parsed.data.email),
        notes: parsed.data.notes.length ? parsed.data.notes : null,
      },
    });
    return NextResponse.json(client);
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
      return duplicateResponse();
    }
    return NextResponse.json(
      { error: "Spremanje klijenta nije uspjelo." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  const dashboard = await getDashboardApiContext();
  if (!dashboard) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(dashboard);
  if (subscriptionBlock) return subscriptionBlock;
  if (dashboard.actor.businessRole !== "OWNER") {
    return NextResponse.json(
      { error: "Samo vlasnik može arhivirati klijenta." },
      { status: 403 },
    );
  }
  const clientId = (await context.params).clientId;
  const archived = await prisma.$transaction((transaction) =>
    archiveClients({
      database: transaction,
      businessId: dashboard.business.id,
      clientIds: [clientId],
      now: new Date(),
      reason: "Klijent je arhiviran.",
    }),
  );
  if (!archived) {
    return NextResponse.json(
      { error: "Klijent nije pronađen." },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true });
}
