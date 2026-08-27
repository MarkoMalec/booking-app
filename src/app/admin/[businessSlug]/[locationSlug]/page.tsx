import Link from "next/link";
import {
  CalendarDays,
  CalendarOff,
  Clock3,
  Scissors,
  UsersRound,
} from "lucide-react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { prisma } from "~/lib/prisma";
import {
  appointmentReadWhere,
  visibleWorkerWhere,
} from "~/lib/authorization/scopes";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";

export default async function Dashboard() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const base = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? "all",
  );
  const timezone =
    context.activeLocation?.timezone ?? context.business.timezone;
  const localDate = formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");
  const dayStart = fromZonedTime(`${localDate}T00:00`, timezone);
  const dayEnd = fromZonedTime(`${localDate}T23:59:59.999`, timezone);
  const appointmentWhere = appointmentReadWhere(context);
  const absenceLocationIds = (
    context.activeLocation ? [context.activeLocation] : context.locations
  )
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.SCHEDULES_VIEW, {
        businessId,
        locationId: location.id,
      }),
    )
    .map((location) => location.id);
  const [
    todayAppointments,
    workersCount,
    servicesCount,
    upcomingSegments,
    absentNowCount,
  ] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        ...appointmentWhere,
        startTime: { gte: dayStart, lte: dayEnd },
        status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"] },
      },
      select: { id: true, bookingId: true },
    }),
    prisma.worker.count({ where: visibleWorkerWhere(context) }),
    context.activeLocation
      ? prisma.locationService.count({
          where: { locationId: context.activeLocation.id, enabled: true },
        })
      : prisma.service.count({ where: { businessId } }),
    prisma.appointment.findMany({
      relationLoadStrategy: "join",
      where: {
        ...appointmentWhere,
        startTime: { gte: new Date() },
        status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
      },
      orderBy: { startTime: "asc" },
      take: 20,
      select: {
        id: true,
        name: true,
        startTime: true,
        service: { select: { name: true } },
        worker: { select: { user: { select: { name: true } } } },
        bookingId: true,
        bookingSequence: true,
        booking: {
          select: {
            appointments: {
              orderBy: { bookingSequence: "asc" },
              select: {
                service: { select: { name: true } },
                worker: { select: { user: { select: { name: true } } } },
              },
            },
          },
        },
      },
    }),
    absenceLocationIds.length
      ? prisma.workerScheduleException.count({
          where: {
            businessId,
            locationId: { in: absenceLocationIds },
            startsAt: { lte: new Date() },
            endsAt: { gt: new Date() },
            worker: visibleWorkerWhere(context),
          },
        })
      : Promise.resolve(0),
  ]);
  const todayCount = new Set(
    todayAppointments.map(
      (appointment) => appointment.bookingId ?? `legacy:${appointment.id}`,
    ),
  ).size;
  const seenUpcoming = new Set<string>();
  const upcoming = upcomingSegments
    .filter((appointment) => {
      const key = appointment.bookingId ?? `legacy:${appointment.id}`;
      if (seenUpcoming.has(key)) return false;
      seenUpcoming.add(key);
      return true;
    })
    .slice(0, 5);
  const stats = [
    {
      label: "Današnji termini",
      value: todayCount,
      icon: CalendarDays,
      href: `${base}/termini/kalendar`,
    },
    {
      label: "Djelatnici",
      value: workersCount,
      icon: UsersRound,
      href: `${base}/djelatnici`,
    },
    {
      label: "Aktivne usluge",
      value: servicesCount,
      icon: Scissors,
      href: `${base}/postavke/salon/usluge`,
    },
    ...(absenceLocationIds.length
      ? [
          {
            label: "Trenutno odsutni",
            value: absentNowCount,
            icon: CalendarOff,
            href: `${base}/odsutnosti`,
          },
        ]
      : []),
  ];
  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 pb-12">
      <div>
        <p className="text-sm font-medium text-primary">Pregled poslovanja</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          {context.activeLocation?.name ?? context.business.name}
        </h1>
        <p className="mt-2 text-muted-foreground">
          Brzi pregled dana i najvažnijih dijelova dashboarda.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="h-full transition hover:border-primary/30 hover:shadow-md">
              <CardContent className="flex items-center gap-4 p-5">
                <div className="rounded-xl bg-primary/10 p-3 text-primary">
                  <stat.icon className="size-5" />
                </div>
                <div>
                  <p className="text-2xl font-semibold">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Sljedeći termini</CardTitle>
          <CardDescription>
            {context.activeLocation
              ? `Najbliže rezervacije na lokaciji ${context.activeLocation.name}.`
              : "Najbliže rezervacije kroz sve lokacije."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <div className="rounded-xl border border-dashed py-12 text-center">
              <Clock3 className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                Nema nadolazećih termina.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {upcoming.map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">{appointment.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(appointment.booking?.appointments ?? [appointment])
                        .map((segment) => segment.service.name)
                        .join(" + ")}{" "}
                      ·{" "}
                      {[
                        ...new Set(
                          (
                            appointment.booking?.appointments ?? [appointment]
                          ).map(
                            (segment) =>
                              segment.worker.user.name ?? "Djelatnik",
                          ),
                        ),
                      ].join(", ")}
                    </p>
                  </div>
                  <time className="text-sm font-medium">
                    {formatInTimeZone(
                      appointment.startTime,
                      timezone,
                      "dd.MM.yyyy. HH:mm",
                    )}
                  </time>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export const dynamic = "force-dynamic";
