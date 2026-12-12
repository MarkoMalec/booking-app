import { PageContainer } from "~/components/admin/page/PageContainer";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  ArrowLeft,
  CalendarDays,
  Hourglass,
  Mail,
  Phone,
  StickyNote,
  UserRound,
} from "lucide-react";
import { ClientBookingDialog } from "~/components/admin/clients/ClientBookingDialog";
import { ClientAppointmentActions } from "~/components/admin/clients/ClientAppointmentActions";
import { ClientFormDialog } from "~/components/admin/clients/ClientFormDialog";
import { ClientReliabilityCard } from "~/components/admin/clients/ClientReliabilityCard";
import { DeleteClientButton } from "~/components/admin/clients/DeleteClientButton";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import type { AuthorizationActor } from "~/lib/authorization/actor";
import { canManageAppointment, hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import {
  appointmentReadWhere,
  visibleWorkerWhere,
} from "~/lib/authorization/scopes";
import { getAllServices } from "~/lib/getAllServices";
import { summarizeClientReliability } from "~/lib/clients/reliability";
import {
  normalizeClientEmail,
  normalizeClientPhone,
} from "~/lib/clients/clientIdentity";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { prisma } from "~/lib/prisma";
import { calendarDateString } from "~/lib/waitlist/entries";
import { APPOINTMENT_STATUS_LABELS } from "~/lib/dashboard/labels";
import {
  isStickyAppointmentStatus,
  resolveAppointmentStatus,
} from "~/lib/scheduling/appointmentStatus";
import { WAITLIST_ENTRY_STATUS_LABELS } from "~/lib/waitlist/settings";
import type { Prisma } from "@prisma/client";

type PageProps = {
  params: Promise<{ clientId: string }>;
  searchParams: Promise<{ historyPage?: string }>;
};
const HISTORY_PAGE_SIZE = 20;
const appointmentItemSelect = {
  id: true,
  startTime: true,
  endTime: true,
  status: true,
  price: true,
  serviceId: true,
  workerId: true,
  locationId: true,
  description: true,
  name: true,
  service: { select: { name: true } },
  worker: { select: { user: { select: { name: true } } } },
} satisfies Prisma.AppointmentSelect;

export default async function ClientProfilePage({
  params,
  searchParams,
}: PageProps) {
  const context = await getDashboardPageContext();
  const adminBase = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? "all",
  );
  const businessId = context.business.id;
  const locationId = context.activeLocation?.id;
  const permissionResource = { businessId, locationId };
  if (
    !hasPermission(context.actor, PERMISSIONS.CLIENTS_VIEW, permissionResource)
  ) {
    notFound();
  }
  const canManageClients = hasPermission(
    context.actor,
    PERMISSIONS.CLIENTS_MANAGE,
    permissionResource,
  );
  const canCreateAppointment =
    !!locationId &&
    (hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_MANAGE_ALL, {
      ...permissionResource,
      workerId: context.actor.workerId,
    }) ||
      hasPermission(context.actor, PERMISSIONS.APPOINTMENTS_MANAGE_OWN, {
        ...permissionResource,
        workerId: context.actor.workerId,
      }));
  const [{ clientId }, query] = await Promise.all([params, searchParams]);
  const requestedHistoryPage = Number(query.historyPage);
  const historyPage =
    Number.isInteger(requestedHistoryPage) && requestedHistoryPage > 0
      ? requestedHistoryPage
      : 1;
  const workerWhere = visibleWorkerWhere(context);
  const appointmentWhere = {
    ...appointmentReadWhere(context),
    clientId,
  } satisfies Prisma.AppointmentWhereInput;
  const now = new Date();
  const canViewWaitlist = hasPermission(
    context.actor,
    PERMISSIONS.WAITLIST_VIEW,
    permissionResource,
  );
  const [
    client,
    future,
    history,
    historyCount,
    services,
    waitlistEntries,
    outcomes,
  ] = await Promise.all([
    prisma.client.findFirst({
      where: { id: clientId, businessId, deletedAt: null },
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
      relationLoadStrategy: "join",
      where: { ...appointmentWhere, startTime: { gte: now } },
      orderBy: { startTime: "asc" },
      take: 100,
      select: appointmentItemSelect,
    }),
    prisma.appointment.findMany({
      relationLoadStrategy: "join",
      where: { ...appointmentWhere, startTime: { lt: now } },
      orderBy: { startTime: "desc" },
      skip: (historyPage - 1) * HISTORY_PAGE_SIZE,
      take: HISTORY_PAGE_SIZE,
      select: appointmentItemSelect,
    }),
    prisma.appointment.count({
      where: { ...appointmentWhere, startTime: { lt: now } },
    }),
    locationId
      ? getAllServices(businessId, locationId, undefined, workerWhere)
      : Promise.resolve([]),
    // Staff look a client up when that client rings, so "am I on the list?"
    // has to be answerable from here and not only from the waiting-list page.
    canViewWaitlist
      ? prisma.waitlistEntry.findMany({
          where: {
            clientId,
            businessId,
            status: { in: ["ACTIVE", "OFFERED"] },
            ...(locationId ? { locationId } : {}),
          },
          orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
          take: 10,
          select: {
            id: true,
            status: true,
            serviceIds: true,
            earliestDate: true,
            latestDate: true,
            worker: { select: { user: { select: { name: true } } } },
          },
        })
      : Promise.resolve([]),
    // The whole record in one pass. The cancellation card needs every visit
    // this client ever had, and once those rows are here the spend total falls
    // out of them -- a second round trip for a sum would be for nothing.
    prisma.appointment.findMany({
      relationLoadStrategy: "join",
      where: appointmentWhere,
      select: {
        status: true,
        startTime: true,
        endTime: true,
        price: true,
        serviceId: true,
        workerId: true,
        locationId: true,
        name: true,
        phone: true,
        email: true,
        service: { select: { name: true } },
        worker: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);
  if (!client) {
    // A merged-away duplicate is still reachable from an old link, a bookmark
    // or an exported report. Its history lives on the surviving profile now, so
    // send the reader there instead of dead-ending on a 404.
    const merged = await prisma.client.findFirst({
      where: { id: clientId, businessId, mergedIntoId: { not: null } },
      select: { mergedIntoId: true },
    });
    if (merged?.mergedIntoId) {
      redirect(`${adminBase}/klijenti/${merged.mergedIntoId}`);
    }
    notFound();
  }
  const timezone = context.activeLocation?.timezone ?? "Europe/Zagreb";
  const historyPageCount = Math.max(
    1,
    Math.ceil(historyCount / HISTORY_PAGE_SIZE),
  );
  const locationNames = new Map(
    context.locations.map((location) => [location.id, location.name] as const),
  );
  const reliability = summarizeClientReliability(
    outcomes.map((appointment) => ({
      status: appointment.status,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      workerId: appointment.workerId,
      workerName: appointment.worker.user.name,
      serviceId: appointment.serviceId,
      serviceName: appointment.service.name,
      locationId: appointment.locationId,
      locationName: locationNames.get(appointment.locationId) ?? "Lokacija",
    })),
    now,
  );
  // The same basis `completedAppointmentWhere` expresses as a query: the visit
  // is over and no cancellation or no-show overrode it.
  const totalSpent = outcomes.reduce(
    (total, appointment) =>
      appointment.endTime <= now &&
      !isStickyAppointmentStatus(appointment.status)
        ? total + (appointment.price ?? 0)
        : total,
    0,
  );
  const serviceOptions = services.map((service) => ({
    id: service.id,
    name: service.name,
    workers: service.workers.map((worker) => ({
      id: worker.id,
      name: worker.name,
      customDuration: worker.customDuration,
    })),
  }));
  // Resolved separately from `serviceOptions`, which is filtered to the
  // services this user can book right now: a request may name a service that
  // has since been disabled, and it still has to be readable.
  const waitlistServiceNames = new Map(
    waitlistEntries.length
      ? (
          await prisma.service.findMany({
            where: {
              businessId,
              id: {
                in: [
                  ...new Set(
                    waitlistEntries.flatMap((entry) => entry.serviceIds),
                  ),
                ],
              },
            },
            select: { id: true, name: true },
          })
        ).map((service) => [service.id, service.name] as const)
      : [],
  );
  // Details this client booked under that differ from the profile. A returning
  // contact never renames the profile, so this is where that history shows.
  const bookedAs = {
    names: distinctOther(
      outcomes.map((a) => a.name),
      client.name,
      normalizeName,
    ),
    phones: distinctOther(
      outcomes.map((a) => a.phone),
      client.phone,
      normalizeClientPhone,
    ),
    emails: distinctOther(
      outcomes.map((a) => a.email),
      client.email,
      normalizeClientEmail,
    ),
  };
  const clientOption = {
    id: client.id,
    name: client.name,
    phone: client.phone ?? "",
    email: client.email ?? "",
  };

  return (
    <PageContainer>
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href={`${adminBase}/klijenti`}>
          <ArrowLeft />
          Svi klijenti
        </Link>
      </Button>
      <div className="flex flex-col gap-5 rounded-2xl bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <UserRound className="size-7" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">Profil klijenta</p>
            <h1 className="truncate text-3xl font-semibold tracking-tight">
              {client.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Klijent od{" "}
              {formatInTimeZone(client.createdAt, timezone, "dd.MM.yyyy.")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageClients && (
            <ClientFormDialog
              mode="edit"
              client={{
                id: client.id,
                name: client.name,
                phone: client.phone ?? "",
                email: client.email ?? "",
                notes: client.notes ?? "",
              }}
            />
          )}
          {canCreateAppointment && (
            <ClientBookingDialog
              client={clientOption}
              services={serviceOptions}
              businessSlug={context.business.slug}
            />
          )}
          {context.actor.businessRole === "OWNER" && (
            <DeleteClientButton clientId={client.id} clientName={client.name} />
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,0.75fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Kontakt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <Contact
                icon={Phone}
                label="Telefon"
                value={client.phone}
                href={client.phone ? `tel:${client.phone}` : undefined}
              />
              <Contact
                icon={Mail}
                label="E-mail"
                value={client.email}
                href={client.email ? `mailto:${client.email}` : undefined}
              />
              {bookedAs.names.length +
                bookedAs.phones.length +
                bookedAs.emails.length >
                0 && (
                <div className="border-t pt-4">
                  <p className="text-xs text-muted-foreground">
                    Rezervirao/la i pod
                  </p>
                  <ul className="mt-1 space-y-0.5 break-all">
                    {[
                      ...bookedAs.names,
                      ...bookedAs.phones,
                      ...bookedAs.emails,
                    ].map((value) => (
                      <li key={value}>{value}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
          {waitlistEntries.length > 0 && (
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Hourglass className="size-4" />
                  Na listi čekanja
                </CardTitle>
                <CardDescription>
                  Javljamo se automatski čim se oslobodi odgovarajući termin.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {waitlistEntries.map((entry) => (
                  <div key={entry.id} className="text-sm">
                    <p className="font-medium">
                      {entry.serviceIds
                        .map((id) => waitlistServiceNames.get(id) ?? "Usluga")
                        .join(" + ")}
                    </p>
                    <p className="text-muted-foreground">
                      {formatInTimeZone(
                        new Date(
                          `${calendarDateString(entry.earliestDate)}T12:00:00.000Z`,
                        ),
                        "UTC",
                        "d.M.",
                      )}
                      {" – "}
                      {formatInTimeZone(
                        new Date(
                          `${calendarDateString(entry.latestDate)}T12:00:00.000Z`,
                        ),
                        "UTC",
                        "d.M.yyyy.",
                      )}
                      {" · "}
                      {entry.worker?.user.name ?? "bilo tko slobodan"}
                      {" · "}
                      {WAITLIST_ENTRY_STATUS_LABELS[entry.status]}
                    </p>
                  </div>
                ))}
                <Button variant="outline" size="sm" asChild>
                  <Link href={`${adminBase}/lista-cekanja`}>
                    Otvori listu čekanja
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <StickyNote className="size-4" />
                Interne bilješke
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {client.notes?.length
                  ? client.notes
                  : "Nema bilješki za ovog klijenta."}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-col gap-1 text-lg">
                <div className="flex items-center gap-2">
                  <StickyNote className="size-4" />
                  Ukupna potrošnja
                </div>
                <p className="text-xs font-light text-muted-foreground">
                  Na temelju{" "}
                  <strong className="font-bold">{historyCount}</strong>{" "}
                  prethodnih termina
                </p>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                €{Math.round(totalSpent * 100) / 100}
              </p>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <ClientReliabilityCard reliability={reliability} />
          <AppointmentSection
            title="Budući termini"
            description="Nadolazeće rezervacije klijenta."
            appointments={future}
            timezone={timezone}
            empty="Klijent nema budućih termina."
            client={clientOption}
            services={serviceOptions}
            businessSlug={context.business.slug}
            actor={context.actor}
            businessId={businessId}
          />
          <AppointmentSection
            title="Povijest termina"
            description="Prethodne rezervacije i statusi."
            appointments={history}
            timezone={timezone}
            empty="Još nema prethodnih termina."
            client={clientOption}
            services={serviceOptions}
            businessSlug={context.business.slug}
            actor={context.actor}
            businessId={businessId}
            pagination={
              historyCount > HISTORY_PAGE_SIZE
                ? {
                    page: historyPage,
                    pageCount: historyPageCount,
                    previousHref:
                      historyPage > 1
                        ? `${adminBase}/klijenti/${clientId}?historyPage=${historyPage - 1}`
                        : null,
                    nextHref:
                      historyPage < historyPageCount
                        ? `${adminBase}/klijenti/${clientId}?historyPage=${historyPage + 1}`
                        : null,
                  }
                : undefined
            }
          />
        </div>
      </div>
    </PageContainer>
  );
}

function Contact({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Phone;
  label: string;
  value: string | null;
  href?: string;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        {href ? (
          <a className="break-all font-medium hover:underline" href={href}>
            {value}
          </a>
        ) : (
          <p className="text-muted-foreground">Nije uneseno</p>
        )}
      </div>
    </div>
  );
}

type AppointmentItem = {
  id: string;
  startTime: Date;
  endTime: Date;
  status: string;
  price: number | null;
  serviceId: number;
  workerId: number;
  locationId: string;
  description: string | null;
  name: string;
  service: { name: string };
  worker: { user: { name: string | null } };
};
function AppointmentSection({
  title,
  description,
  appointments,
  timezone,
  empty,
  client,
  services,
  businessSlug,
  actor,
  businessId,
  pagination,
}: {
  title: string;
  description: string;
  appointments: AppointmentItem[];
  timezone: string;
  empty: string;
  client: { id: string; name: string; phone: string; email: string };
  services: {
    id: number;
    name: string;
    workers: { id: number; name: string; customDuration: number }[];
  }[];
  businessSlug: string;
  actor: AuthorizationActor;
  businessId: string;
  pagination?: {
    page: number;
    pageCount: number;
    previousHref: string | null;
    nextHref: string | null;
  };
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {appointments.length === 0 ? (
          <div className="rounded-xl border border-dashed py-10 text-center">
            <CalendarDays className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
          </div>
        ) : (
          <div className="divide-y">
            {appointments.map((appointment) => (
              <div
                key={appointment.id}
                className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{appointment.service.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {appointment.worker.user.name ?? "Djelatnik"} ·{" "}
                    {formatInTimeZone(
                      appointment.startTime,
                      timezone,
                      "dd.MM.yyyy. HH:mm",
                    )}
                    –{formatInTimeZone(appointment.endTime, timezone, "HH:mm")}
                    {normalizeName(appointment.name) !==
                      normalizeName(client.name) && (
                      <> · kao „{appointment.name}“</>
                    )}
                  </p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <span className="w-fit rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium">
                    {
                      APPOINTMENT_STATUS_LABELS[
                        resolveAppointmentStatus(appointment)
                      ]
                    }
                  </span>
                  {canManageAppointment(actor, {
                    businessId,
                    locationId: appointment.locationId,
                    workerId: appointment.workerId,
                  }) && (
                    <ClientAppointmentActions
                      appointment={{
                        id: appointment.id,
                        serviceId: appointment.serviceId,
                        workerId: appointment.workerId,
                        startTime: appointment.startTime.toISOString(),
                        description: appointment.description ?? "",
                        status: appointment.status,
                      }}
                      client={client}
                      services={services}
                      businessSlug={businessSlug}
                      timezone={timezone}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {pagination && (
          <div className="mt-5 flex items-center justify-between border-t pt-4 text-sm">
            <Button
              asChild
              variant="outline"
              size="sm"
              disabled={!pagination.previousHref}
            >
              <Link href={pagination.previousHref ?? "#"}>Prethodna</Link>
            </Button>
            <span className="text-muted-foreground">
              Stranica {pagination.page} od {pagination.pageCount}
            </span>
            <Button
              asChild
              variant="outline"
              size="sm"
              disabled={!pagination.nextHref}
            >
              <Link href={pagination.nextHref ?? "#"}>Sljedeća</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function normalizeName(value?: string | null) {
  const normalized = value?.trim().replace(/\s+/g, " ").toLowerCase();
  return normalized?.length ? normalized : null;
}

/** Each value once, skipping blanks and whatever matches `current`. */
function distinctOther(
  values: (string | null)[],
  current: string | null,
  normalize: (value?: string | null) => string | null,
) {
  const skip = normalize(current);
  const seen = new Map<string, string>();
  for (const value of values) {
    const key = normalize(value);
    if (key && key !== skip && !seen.has(key)) seen.set(key, value!.trim());
  }
  return [...seen.values()];
}

export const dynamic = "force-dynamic";
