import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { prisma } from "~/lib/prisma";

/**
 * "Who performs this service" from the service's side. Writes the same
 * WorkerService rows as the worker's own services page, behind the same
 * per-worker lock, and only for workers at the active location: someone at
 * another location keeps whatever they had.
 */

type Context = { params: Promise<{ serviceId: string }> };

const bodySchema = z
  .object({ workerIds: z.array(z.number().int().positive()).max(200) })
  .strict();

export async function PUT(request: NextRequest, context: Context) {
  const access = await requireLocationPermission(PERMISSIONS.WORKERS_MANAGE);
  if (!access.ok) return access.response;
  const serviceId = Number((await context.params).serviceId);
  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    return NextResponse.json(
      { error: "Neispravan ID usluge." },
      { status: 400 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Popis djelatnika nije ispravan." },
      { status: 400 },
    );
  }

  const businessId = access.context.business.id;
  const locationId = access.location.id;
  const now = new Date();
  const [service, workers] = await Promise.all([
    prisma.service.count({
      where: {
        id: serviceId,
        businessId,
        archivedAt: null,
        locations: { some: { locationId, enabled: true } },
      },
    }),
    // Same reach as the worker's own services page.
    prisma.worker.findMany({
      where: {
        businessId,
        OR: [
          { locationAssignments: { some: { locationId } } },
          {
            transfers: {
              some: {
                destinationLocationId: locationId,
                status: "APPROVED",
                startsAt: { lte: now },
                endsAt: { gt: now },
              },
            },
          },
        ],
      },
      orderBy: { id: "asc" },
      select: { id: true },
    }),
  ]);
  if (!service) {
    return NextResponse.json(
      { error: "Usluga nije pronađena ili se ne nudi na ovoj lokaciji." },
      { status: 404 },
    );
  }
  const reachable = new Set(workers.map((worker) => worker.id));
  const wanted = new Set(parsed.data.workerIds);
  if ([...wanted].some((id) => !reachable.has(id))) {
    return NextResponse.json(
      { error: "Djelatnik ne radi na ovoj lokaciji." },
      { status: 400 },
    );
  }

  await prisma.$transaction(async (transaction) => {
    // Ascending ids, so two saves never wait on each other's locks in reverse.
    for (const { id: workerId } of workers) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(20260825, ${workerId}::integer)`;
      if (wanted.has(workerId)) {
        await transaction.workerService.upsert({
          where: { workerId_serviceId: { workerId, serviceId } },
          create: { workerId, serviceId },
          update: {},
        });
      } else {
        await transaction.workerService.deleteMany({
          where: { workerId, serviceId },
        });
      }
    }
  });
  return NextResponse.json({ workerIds: [...wanted] });
}
