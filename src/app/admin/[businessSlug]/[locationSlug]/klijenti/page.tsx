import type { Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarClock, ContactRound, UserPlus } from "lucide-react";
import { ClientDataTable } from "~/components/admin/clients/ClientDataTable";
import { ClientFormDialog } from "~/components/admin/clients/ClientFormDialog";
import { Card, CardContent } from "~/components/ui/card";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

type PageProps = {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    sort?: string;
    direction?: string;
  }>;
};

const allowedPageSizes = [10, 20, 50];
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
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Nemate pristup klijentima</h1>
        <p className="mt-2 text-muted-foreground">
          Za pristup zajedničkoj bazi klijenata potrebna je posebna ovlast.
        </p>
      </div>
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
  const requestedPageSize = Number.parseInt(params.pageSize ?? "10", 10);
  const pageSize = allowedPageSizes.includes(requestedPageSize)
    ? requestedPageSize
    : 10;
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
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const filteredCount = await prisma.client.count({ where });
  const pageCount = Math.max(1, Math.ceil(filteredCount / pageSize));
  const safePage = Math.min(page, pageCount);
  const [clients, totalClients, upcomingClients, newClients] =
    await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: [orderBy, { name: "asc" }],
        skip: (safePage - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          createdAt: true,
          _count: { select: { appointments: true } },
          appointments: {
            where: {
              startTime: { gte: now },
              status: { notIn: ["CANCELLED_CLIENT", "CANCELLED_SALON"] },
            },
            orderBy: { startTime: "asc" },
            take: 1,
            select: {
              startTime: true,
              service: { select: { name: true } },
            },
          },
        },
      }),
      prisma.client.count({ where: { businessId, deletedAt: null } }),
      prisma.client.count({
        where: {
          businessId,
          deletedAt: null,
          appointments: {
            some: {
              startTime: { gte: now },
              status: { notIn: ["CANCELLED_CLIENT", "CANCELLED_SALON"] },
            },
          },
        },
      }),
      prisma.client.count({
        where: {
          businessId,
          deletedAt: null,
          createdAt: { gte: thisMonth },
        },
      }),
    ]);
  const directory = clients.map((client) => ({
    id: client.id,
    name: client.name,
    phone: client.phone,
    email: client.email,
    appointmentCount: client._count.appointments,
    createdAt: formatInTimeZone(client.createdAt, timezone, "dd.MM.yyyy."),
    nextAppointment: client.appointments[0]
      ? `${formatInTimeZone(client.appointments[0].startTime, timezone, "dd.MM.yyyy. 'u' HH:mm")} · ${client.appointments[0].service.name}`
      : null,
  }));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Baza klijenata</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Klijenti
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Kontakti, povijest termina i brzo rezerviranje za stalne klijente.
          </p>
        </div>
        {canManage && <ClientFormDialog mode="create" />}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "Ukupno klijenata",
            value: totalClients,
            icon: ContactRound,
          },
          {
            label: "S budućim terminom",
            value: upcomingClients,
            icon: CalendarClock,
          },
          { label: "Novi ovaj mjesec", value: newClients, icon: UserPlus },
        ].map((item) => (
          <Card key={item.label} className="shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-xl bg-primary/10 p-3 text-primary">
                <item.icon className="size-5" />
              </div>
              <div>
                <p className="text-2xl font-semibold">{item.value}</p>
                <p className="text-sm text-muted-foreground">{item.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ClientDataTable
        clients={directory}
        page={safePage}
        pageSize={pageSize}
        filteredCount={filteredCount}
        search={search}
        sort={sort}
        direction={direction}
        canBulkManage={context.actor.businessRole === "OWNER"}
      />
    </div>
  );
}

export const dynamic = "force-dynamic";
