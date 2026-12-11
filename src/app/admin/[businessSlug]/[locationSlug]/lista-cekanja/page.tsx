import type { Prisma } from "@prisma/client";
import { WaitlistManager } from "~/components/admin/waitlist/WaitlistManager";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { adminPath } from "~/lib/admin/routes";
import { calendarDateString } from "~/lib/waitlist/entries";
import {
  waitlistSettingsFrom,
  WAITLIST_SETTINGS_SELECT,
} from "~/lib/waitlist/settings";

/**
 * The waiting list, per location.
 *
 * Ordered exactly the way the engine orders it -- priority, then longest
 * waiting -- so what staff see at the top is genuinely who gets the next freed
 * slot. Anything else would make the "offer it to them" button feel arbitrary.
 */

const VIEWS = ["OPEN", "OFFERED", "CLOSED", "ALL"] as const;
type View = (typeof VIEWS)[number];

const VIEW_FILTERS: Record<View, Prisma.WaitlistEntryWhereInput> = {
  OPEN: { status: { in: ["ACTIVE", "OFFERED"] } },
  OFFERED: { status: "OFFERED" },
  CLOSED: { status: { in: ["BOOKED", "EXPIRED", "CANCELLED"] } },
  ALL: {},
};

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; search?: string }>;
}) {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Odaberite lokaciju</h1>
        <p className="mt-2 text-muted-foreground">
          Lista čekanja se vodi po lokaciji, jer se termini oslobađaju u
          rasporedu jedne lokacije.
        </p>
      </div>
    );
  }

  const resource = { businessId: context.business.id, locationId: location.id };
  if (!hasPermission(context.actor, PERMISSIONS.WAITLIST_VIEW, resource)) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Nemate pristup listi čekanja</h1>
        <p className="mt-2 text-muted-foreground">
          Za pregled liste čekanja potrebna je posebna ovlast.
        </p>
      </div>
    );
  }
  const canManage = hasPermission(
    context.actor,
    PERMISSIONS.WAITLIST_MANAGE,
    resource,
  );

  const params = await searchParams;
  const view: View = VIEWS.includes(params.view as View)
    ? (params.view as View)
    : "OPEN";
  const search = params.search?.trim().slice(0, 80) ?? "";
  const phoneSearch = search.replace(/[^0-9]/g, "");

  const baseWhere: Prisma.WaitlistEntryWhereInput = {
    businessId: context.business.id,
    locationId: location.id,
  };
  const where: Prisma.WaitlistEntryWhereInput = {
    ...baseWhere,
    ...VIEW_FILTERS[view],
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
            ...(phoneSearch ? [{ phone: { contains: phoneSearch } }] : []),
          ],
        }
      : {}),
  };

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60_000);

  const [
    settings,
    entries,
    services,
    workers,
    openCount,
    offeredCount,
    filledCount,
    closedCount,
  ] = await Promise.all([
    prisma.locationSettings.findUnique({
      where: { locationId: location.id },
      select: WAITLIST_SETTINGS_SELECT,
    }),
    prisma.waitlistEntry.findMany({
      where,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 200,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        note: true,
        serviceIds: true,
        status: true,
        source: true,
        priority: true,
        earliestDate: true,
        latestDate: true,
        daysOfWeek: true,
        earliestTime: true,
        latestTime: true,
        notifiedCount: true,
        lastNotifiedAt: true,
        createdAt: true,
        closedReason: true,
        worker: { select: { id: true, user: { select: { name: true } } } },
        offers: {
          where: { status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            startTime: true,
            expiresAt: true,
            holdsSlot: true,
          },
        },
      },
    }),
    prisma.service.findMany({
      where: {
        businessId: context.business.id,
        archivedAt: null,
        locations: { some: { locationId: location.id, enabled: true } },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.worker.findMany({
      where: {
        businessId: context.business.id,
        status: "ACTIVE",
        locationAssignments: { some: { locationId: location.id } },
      },
      orderBy: { id: "asc" },
      select: { id: true, user: { select: { name: true } } },
    }),
    prisma.waitlistEntry.count({
      where: { ...baseWhere, status: "ACTIVE" },
    }),
    prisma.waitlistEntry.count({
      where: { ...baseWhere, status: "OFFERED" },
    }),
    prisma.waitlistEntry.count({
      where: {
        ...baseWhere,
        status: "BOOKED",
        closedAt: { gte: thirtyDaysAgo },
      },
    }),
    prisma.waitlistEntry.count({
      where: {
        ...baseWhere,
        status: { in: ["BOOKED", "EXPIRED", "CANCELLED"] },
        closedAt: { gte: thirtyDaysAgo },
      },
    }),
  ]);

  const serviceName = new Map(
    services.map((service) => [service.id, service.name]),
  );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <WaitlistManager
        locationName={location.name}
        timezone={location.timezone}
        settings={waitlistSettingsFrom(settings)}
        settingsHref={adminPath(
          context.business.slug,
          location.slug,
          "postavke/lokacija/lista-cekanja",
        )}
        canManage={canManage}
        view={view}
        search={search}
        stats={{
          open: openCount,
          offered: offeredCount,
          filled: filledCount,
          closed: closedCount,
        }}
        services={services}
        workers={workers.map((worker) => ({
          id: worker.id,
          name: worker.user.name ?? `Djelatnik ${worker.id}`,
        }))}
        entries={entries.map((entry) => ({
          id: entry.id,
          name: entry.name,
          phone: entry.phone,
          email: entry.email,
          note: entry.note,
          status: entry.status,
          source: entry.source,
          priority: entry.priority,
          serviceNames: entry.serviceIds.map(
            (id) => serviceName.get(id) ?? "Usluga",
          ),
          workerName: entry.worker?.user.name ?? null,
          earliestDate: calendarDateString(entry.earliestDate),
          latestDate: calendarDateString(entry.latestDate),
          daysOfWeek: entry.daysOfWeek,
          earliestTime: entry.earliestTime,
          latestTime: entry.latestTime,
          notifiedCount: entry.notifiedCount,
          lastNotifiedAt: entry.lastNotifiedAt?.toISOString() ?? null,
          createdAt: entry.createdAt.toISOString(),
          closedReason: entry.closedReason,
          pendingOffer: entry.offers[0]
            ? {
                id: entry.offers[0].id,
                startTime: entry.offers[0].startTime.toISOString(),
                expiresAt: entry.offers[0].expiresAt.toISOString(),
                holdsSlot: entry.offers[0].holdsSlot,
              }
            : null,
        }))}
      />
    </div>
  );
}

export const dynamic = "force-dynamic";
