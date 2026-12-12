import type { Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { ClientDataTable } from "~/components/admin/clients/ClientDataTable";
import { ClientFormDialog } from "~/components/admin/clients/ClientFormDialog";
import { DuplicateClientsDialog } from "~/components/admin/clients/DuplicateClientsDialog";
import { PageContainer } from "~/components/admin/page/PageContainer";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

type PageProps = {
  searchParams: Promise<{
    page?: string;
    filter?: string;
    search?: string;
    sort?: string;
    direction?: string;
  }>;
};

const PAGE_SIZE = 25;
const FILTERS = ["upcoming", "new"] as const;
type Filter = (typeof FILTERS)[number];
const LIVE_STATUSES: Prisma.EnumAppointmentStatusFilter = {
  notIn: ["CANCELLED_CLIENT", "CANCELLED_SALON"],
};
const sortableColumns = ["name", "createdAt", "appointmentCount"] as const;
type SortColumn = (typeof sortableColumns)[number];

export default async function ClientsPage({ searchParams }: PageProps) {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const permissionResource = {
    businessId,
    locationId: context.activeLocation?.id,
  };
  const canView = hasPermission(
    context.actor,
    PERMISSIONS.CLIENTS_VIEW,
    permissionResource,
  );
  if (!canView) {
    return (
      <PageContainer>
        <PageHeader
          destination="clients"
          description="Za pristup zajedničkoj bazi klijenata potrebna je posebna ovlast."
        />
      </PageContainer>
    );
  }
  const canManage = hasPermission(
    context.actor,
    PERMISSIONS.CLIENTS_MANAGE,
    permissionResource,
  );
  const params = await searchParams;
  const timezone = context.activeLocation?.timezone ?? "Europe/Zagreb";
  const now = new Date();
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const filter = FILTERS.includes(params.filter as Filter)
    ? (params.filter as Filter)
    : null;
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const search = params.search?.trim().slice(0, 100) ?? "";
  const sort: SortColumn = sortableColumns.includes(params.sort as SortColumn)
    ? (params.sort as SortColumn)
    : "createdAt";
  const direction: Prisma.SortOrder =
    params.direction === "asc" ? "asc" : "desc";
  const phoneSearch = search.replace(/[^0-9]/g, "");
  const where: Prisma.ClientWhereInput = {
    businessId,
    deletedAt: null,
    ...(filter === "upcoming"
      ? {
          appointments: {
            some: { startTime: { gte: now }, status: LIVE_STATUSES },
          },
        }
      : {}),
    ...(filter === "new" ? { createdAt: { gte: thisMonth } } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
            ...(phoneSearch
              ? [{ normalizedPhone: { contains: phoneSearch } }]
              : []),
          ],
        }
      : {}),
  };
  const orderBy: Prisma.ClientOrderByWithRelationInput =
    sort === "appointmentCount"
      ? { appointments: { _count: direction } }
      : { [sort]: direction };
  const filteredCount = await prisma.client.count({ where });
  const pageCount = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const clients = await prisma.client.findMany({
    where,
    orderBy: [orderBy, { name: "asc" }],
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      createdAt: true,
      _count: { select: { appointments: true } },
      appointments: {
        where: { startTime: { gte: now }, status: LIVE_STATUSES },
        orderBy: { startTime: "asc" },
        take: 1,
        select: { startTime: true, service: { select: { name: true } } },
      },
    },
  });
  const clientIds = clients.map((client) => client.id);
  const [lastVisits, noShows] = await Promise.all([
    prisma.appointment.groupBy({
      by: ["clientId"],
      where: {
        clientId: { in: clientIds },
        startTime: { lt: now },
        status: LIVE_STATUSES,
      },
      _max: { startTime: true },
    }),
    prisma.appointment.groupBy({
      by: ["clientId"],
      where: { clientId: { in: clientIds }, status: "NO_SHOW" },
      _count: { _all: true },
    }),
  ]);
  const lastVisit = new Map(
    lastVisits.map((row) => [row.clientId, row._max.startTime]),
  );
  const noShowCount = new Map(
    noShows.map((row) => [row.clientId, row._count._all]),
  );
  const directory = clients.map((client) => {
    const next = client.appointments[0];
    const last = lastVisit.get(client.id);
    return {
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
      appointmentCount: client._count.appointments,
      isNew: client.createdAt >= thisMonth,
      noShows: noShowCount.get(client.id) ?? 0,
      lastVisit: last ? formatInTimeZone(last, timezone, "d.M.yyyy.") : null,
      nextAppointment: next
        ? `${formatInTimeZone(next.startTime, timezone, "d.M. 'u' HH:mm")} · ${next.service.name}`
        : null,
    };
  });

  return (
    <PageContainer>
      <PageHeader
        destination="clients"
        description="Kontakti i povijest termina. Pronađite klijenta i rezervirajte mu termin."
        actions={
          <>
            {/* Merging is owner-only, so finding what to merge is too. */}
            {context.actor.businessRole === "OWNER" && (
              <DuplicateClientsDialog />
            )}
            {canManage && <ClientFormDialog mode="create" />}
          </>
        }
      />
      <ClientDataTable
        clients={directory}
        page={safePage}
        pageSize={PAGE_SIZE}
        filteredCount={filteredCount}
        filter={filter}
        search={search}
        sort={sort}
        direction={direction}
        canBulkManage={context.actor.businessRole === "OWNER"}
      />
    </PageContainer>
  );
}

export const dynamic = "force-dynamic";
