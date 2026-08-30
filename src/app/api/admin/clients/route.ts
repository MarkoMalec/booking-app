import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { getDashboardApiContext } from "~/lib/location/context";
import {
  normalizeClientEmail,
  normalizeClientPhone,
} from "~/lib/clients/clientIdentity";
import { prisma } from "~/lib/prisma";
import { clientSchema } from "~/lib/scheduling/contracts";

function duplicateResponse() {
  return NextResponse.json(
    { error: "Klijent s ovim telefonom ili e-mail adresom već postoji." },
    { status: 409 },
  );
}

export async function POST(request: NextRequest) {
  const context = await getDashboardApiContext();
  if (!context) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  const subscriptionBlock = await subscriptionWriteBlock(context);
  if (subscriptionBlock) return subscriptionBlock;
  const canManage = hasPermission(context.actor, PERMISSIONS.CLIENTS_MANAGE, {
    businessId: context.business.id,
    locationId: context.activeLocation?.id,
  });
  if (!canManage) {
    return NextResponse.json(
      { error: "Nemate pravo uređivati klijente." },
      { status: 403 },
    );
  }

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

    const client = await prisma.client.create({
      data: {
        businessId: context.business.id,
        name: parsed.data.name,
        phone: parsed.data.phone.length ? parsed.data.phone : null,
        normalizedPhone: normalizeClientPhone(parsed.data.phone),
        email: parsed.data.email?.length ? parsed.data.email : null,
        normalizedEmail: normalizeClientEmail(parsed.data.email),
        notes: parsed.data.notes.length ? parsed.data.notes : null,
      },
    });
    return NextResponse.json(client, { status: 201 });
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
      { error: "Kreiranje klijenta nije uspjelo." },
      { status: 500 },
    );
  }
}
