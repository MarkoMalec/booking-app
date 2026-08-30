import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Clock3, Mail, Phone, Scissors } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { getWorkerOverview } from "~/lib/admin/getWorkerDetail";
import { formatInTimeZone } from "date-fns-tz";
import { getDashboardPageContext } from "~/lib/location/context";
import { WorkerLocationAssignments } from "~/components/admin/WorkerLocationAssignments";
import { prisma } from "~/lib/prisma";
import { canViewAppointment, hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { adminPath } from "~/lib/admin/routes";

export default async function WorkerPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const context = await getDashboardPageContext();
  const canViewWorker =
    userId === context.actor.userId ||
    hasPermission(context.actor, PERMISSIONS.WORKERS_VIEW, {
      businessId: context.business.id,
      locationId: context.activeLocation?.id,
    });
  if (!canViewWorker) notFound();
  const [user, locations] = await Promise.all([
    getWorkerOverview(context.business.id, userId, context.activeLocation?.id),
    context.actor.businessRole === "OWNER"
      ? prisma.location.findMany({
          where: { businessId: context.business.id, status: "ACTIVE" },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  if (!user?.workerProfile) notFound();
  const profile = user.workerProfile;
  const adminBase = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? "all",
  );
  const base = `${adminBase}/djelatnici/${userId}`;
  const timezone = context.activeLocation?.timezone ?? "Europe/Zagreb";
  const visibleAppointments = profile.appointments.filter((appointment) =>
    canViewAppointment(context.actor, {
      businessId: context.business.id,
      locationId: context.activeLocation?.id ?? appointment.locationId,
      workerId: profile.id,
    }),
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <SummaryCard
          icon={Scissors}
          label="Aktivne usluge"
          value={String(profile._count.services)}
          href={`${base}/usluge`}
        />
        <SummaryCard
          icon={CalendarClock}
          label="Tjedne smjene"
          value={String(profile._count.shifts)}
          href={`${base}/raspored`}
        />
        <SummaryCard
          icon={Clock3}
          label="Sljedeći termini"
          value={String(visibleAppointments.length)}
          href={`${adminBase}/termini/kalendar`}
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Kontakt i profil</CardTitle>
            <CardDescription>Brzi pregled osnovnih podataka.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="flex items-start gap-2">
              <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-all">
                {user.email ?? "Nije uneseno"}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="size-4 shrink-0 text-muted-foreground" />
              {user.phone ?? "Nije uneseno"}
            </p>
            <p className="rounded-lg bg-muted/50 p-3 text-muted-foreground">
              {user.bio?.length
                ? user.bio
                : "Biografija ili interne napomene nisu unesene."}
            </p>
            <Link
              href={`${base}/profil`}
              className="inline-block font-medium text-primary"
            >
              Uredi profil →
            </Link>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Nadolazeći termini</CardTitle>
            <CardDescription>
              Sljedećih pet rezervacija ovog djelatnika.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {visibleAppointments.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nema nadolazećih termina.
              </p>
            ) : (
              <div className="divide-y">
                {visibleAppointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {appointment.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {appointment.service.name}
                      </p>
                    </div>
                    <time className="shrink-0 text-right text-sm">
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
      {context.actor.businessRole === "OWNER" && (
        <WorkerLocationAssignments
          workerId={profile.id}
          locations={locations}
          assignments={profile.locationAssignments.map((assignment) => ({
            id: assignment.id,
            locationId: assignment.locationId,
            locationName: assignment.location.name,
            kind: assignment.kind,
          }))}
        />
      )}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Scissors;
  label: string;
  value: string;
  href: string;
}) {
  return (
    <Link href={href}>
      <Card className="h-full transition hover:border-primary/30 hover:shadow-md">
        <CardContent className="flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <div className="shrink-0 rounded-xl bg-primary/10 p-2.5 text-primary sm:p-3">
            <Icon className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-semibold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
