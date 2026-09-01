import { AppointmentStatus, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { appointmentReadWhere } from "~/lib/authorization/scopes";
import { subscriptionWriteBlock } from "~/lib/api/authorization";
import { archiveClients } from "~/lib/clients/archive";
import { getDashboardApiContext } from "~/lib/location/context";
import {
  normalizeClientEmail,
  normalizeClientPhone,
} from "~/lib/clients/clientIdentity";
import { prisma } from "~/lib/prisma";
import { clientSchema } from "~/lib/scheduling/contracts";
import { completedAppointmentWhere } from "~/lib/scheduling/appointmentStatus";

type Context = { params: Promise<{ clientId: string }> };

function duplicateResponse() {
  return NextResponse.json(
    { error: "Klijent s ovim telefonom ili e-mail adresom već postoji." },
    { status: 409 },
  );
}

const schedulerAppointmentSelect = {
  id: true,
  startTime: true,
  endTime: true,
  status: true,
  service: { select: { name: true } },
  worker: { select: { user: { select: { name: true } } } },
  location: { select: { name: true } },
} satisfies Prisma.AppointmentSelect;

export async function GET(_request: NextRequest, context: Context) {
  const dashboard = await getDashboardApiContext();
  if (!dashboard) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  if (
    !hasPermission(dashboard.actor, PERMISSIONS.CLIENTS_VIEW, {
      businessId: dashboard.business.id,
      locationId: dashboard.activeLocation?.id,
    })
  ) {
    return NextResponse.json(
      { error: "Nemate pravo pregledavati klijente." },
      { status: 403 },
    );
  }

  const clientId = (await context.params).clientId;
  const now = new Date();
  const appointmentScope = {
    AND: [appointmentReadWhere(dashboard), { clientId }],
  } satisfies Prisma.AppointmentWhereInput;
  const [
    client,
    futureAppointments,
    pastAppointments,
    appointmentCount,
    completedCount,
  ] = await Promise.all([
    prisma.client.findFirst({
      where: {
        id: clientId,
        businessId: dashboard.business.id,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        notes: true,
        createdAt: true,
      },
    }),
    prisma.appointment.findMany({
      where: {
        ...appointmentScope,
        startTime: { gte: now },
        status: {
          notIn: [
            AppointmentStatus.CANCELLED_CLIENT,
            AppointmentStatus.CANCELLED_SALON,
          ],
        },
      },
      orderBy: { startTime: "asc" },
      take: 3,
      select: schedulerAppointmentSelect,
    }),
    prisma.appointment.findMany({
      where: { ...appointmentScope, startTime: { lt: now } },
      orderBy: { startTime: "desc" },
      take: 3,
      select: schedulerAppointmentSelect,
    }),
    prisma.appointment.count({ where: appointmentScope }),
    prisma.appointment.count({
      where: { ...appointmentScope, ...completedAppointmentWhere() },
    }),
  ]);

  if (!client) {
    return NextResponse.json(
      { error: "Klijent nije pronađen." },
      { status: 404 },
    );
  }

  const serializeAppointment = (
    appointment: (typeof futureAppointments)[number],
  ) => ({
    id: appointment.id,
    startTime: appointment.startTime.toISOString(),
    endTime: appointment.endTime.toISOString(),
    status: appointment.status,
    serviceName: appointment.service.name,
    workerName: appointment.worker.user.name ?? "Djelatnik",
    locationName: appointment.location.name,
  });

  return NextResponse.json({
    client: {
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
      notes: client.notes,
      createdAt: client.createdAt.toISOString(),
      appointmentCount,
      completedCount,
      futureAppointments: futureAppointments.map(serializeAppointment),
      pastAppointments: pastAppointments.map(serializeAppointment),
    },
  });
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
