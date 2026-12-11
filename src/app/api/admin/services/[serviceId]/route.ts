import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { normalizeHexColor } from "~/lib/colors";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { BLOCKING_APPOINTMENT_STATUSES } from "~/lib/scheduling/appointmentStatus";
import {
  serviceArchiveSchema,
  serviceSchema,
} from "~/lib/scheduling/contracts";
import { applyUnattendedWindowToFutureAppointments } from "~/lib/scheduling/unattendedBackfill";

/** The overlap trigger's error, raised when a backfill would strand a visit. */
function isOverlapError(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2004") ||
    (error instanceof Error &&
      (error.message.includes("23P01") ||
        error.message.includes("overlaps a blocking")))
  );
}

type Context = { params: Promise<{ serviceId: string }> };

export async function PUT(request: NextRequest, context: Context) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const serviceId = Number((await context.params).serviceId);
  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    return NextResponse.json(
      { error: "Neispravan ID usluge." },
      { status: 400 },
    );
  }

  const parsed = serviceSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Podaci usluge nisu ispravni.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const exists = await prisma.service.count({
    where: {
      id: serviceId,
      businessId: access.context.business.id,
      archivedAt: null,
    },
  });
  if (!exists)
    return NextResponse.json(
      { error: "Usluga nije pronađena." },
      { status: 404 },
    );

  if (parsed.data.categoryId) {
    const categoryExists = await prisma.serviceCategory.count({
      where: {
        id: parsed.data.categoryId,
        businessId: access.context.business.id,
      },
    });
    if (!categoryExists) {
      return NextResponse.json(
        { error: "Kategorija nije pronađena." },
        { status: 400 },
      );
    }
  }

  const offsetMinutes = parsed.data.unattendedOffsetMinutes;
  const durationMinutes = parsed.data.unattendedDurationMinutes;
  // Only ever forward, and only when there is a window to apply: taking one
  // away must not reach into visits that are already arranged around it.
  const backfills =
    parsed.data.applyToFutureAppointments &&
    offsetMinutes !== null &&
    durationMinutes !== null;

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.service.update({
        where: { id: serviceId },
        data: {
          name: parsed.data.name,
          description: parsed.data.description || null,
          duration: parsed.data.duration,
          price: parsed.data.price,
          // Absent means "leave it alone": the colour is not something every
          // caller of this endpoint has an opinion about.
          ...(parsed.data.color
            ? { color: normalizeHexColor(parsed.data.color) }
            : {}),
          unattendedOffsetMinutes: offsetMinutes,
          unattendedDurationMinutes: durationMinutes,
          categoryId: parsed.data.categoryId ?? null,
        },
      });
      const updatedAppointments = backfills
        ? await applyUnattendedWindowToFutureAppointments(transaction, {
            businessId: access.context.business.id,
            serviceId,
            offsetMinutes,
            durationMinutes,
          })
        : 0;
      return { ...updated, updatedAppointments };
    });
    return NextResponse.json(result);
  } catch (error) {
    if (isOverlapError(error)) {
      return NextResponse.json(
        {
          error:
            "Ništa nije spremljeno: primjena na buduće termine ostavila bi već zakazani međutermin u vremenu kada djelatnik radi s klijentom. Isključite „Primijeni i na buduće termine” ili prvo premjestite te međutermine.",
        },
        { status: 409 },
      );
    }
    throw error;
  }
}

/**
 * Retire a service, or bring one back.
 *
 * A service is never deleted. `Appointment.serviceId` is required and its
 * foreign key is RESTRICT, so a visit can never be left without one -- and
 * rewriting what a past visit was (its name, its price, how long it took) to
 * make a row disappear would be a worse answer than keeping it. So the row
 * stays and is withdrawn from everything forward-looking instead: the catalog,
 * the booking form, worker assignment, waiting-list matching and the plan's
 * service allowance all filter on `archivedAt`.
 *
 * Restoring is the same switch the other way, which is why one handler owns
 * both directions.
 */
export async function PATCH(request: NextRequest, context: Context) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;
  const businessId = access.context.business.id;
  const serviceId = Number((await context.params).serviceId);
  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    return NextResponse.json(
      { error: "Neispravan ID usluge." },
      { status: 400 },
    );
  }

  const parsed = serviceArchiveSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Potvrdite arhiviranje usluge." },
      { status: 400 },
    );
  }

  const { count } = await prisma.service.updateMany({
    where: { id: serviceId, businessId },
    data: { archivedAt: parsed.data.archived ? new Date() : null },
  });
  if (!count)
    return NextResponse.json(
      { error: "Usluga nije pronađena." },
      { status: 404 },
    );

  // Only what is still ahead is worth reporting: those are the visits whose
  // service the owner has just taken off the board, and staff may want to move
  // them. Everything in the past keeps rendering exactly as it always did.
  const futureAppointments = parsed.data.archived
    ? await prisma.appointment.count({
        where: {
          businessId,
          serviceId,
          startTime: { gt: new Date() },
          status: { in: BLOCKING_APPOINTMENT_STATUSES },
        },
      })
    : 0;

  return NextResponse.json({
    archived: parsed.data.archived,
    futureAppointments,
  });
}
