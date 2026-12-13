import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarRange } from "lucide-react";
import { WorkerScheduleEditor } from "~/components/admin/WorkerScheduleEditor";
import { Button } from "~/components/ui/button";
import { WorkerLocationPicker } from "~/components/admin/WorkerLocationPicker";
import {
  getWorkerSchedule,
  resolveWorkerTabLocation,
} from "~/lib/admin/getWorkerDetail";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { prisma } from "~/lib/prisma";

export default async function WorkerSchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ lokacija?: string }>;
}) {
  const { userId } = await params;
  const context = await getDashboardPageContext();
  const { location, choices } = await resolveWorkerTabLocation(
    context,
    userId,
    (await searchParams).lokacija,
  );
  if (
    !location ||
    !hasPermission(context.actor, PERMISSIONS.SCHEDULES_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    })
  )
    notFound();
  const [user, openingHours] = await Promise.all([
    getWorkerSchedule(context.business.id, userId, location.id),
    // Shown shifts — and the hours they add up to — are clipped to these.
    prisma.locationOpeningHour.findMany({
      where: { locationId: location.id },
      orderBy: { dayOfWeek: "asc" },
      select: {
        dayOfWeek: true,
        opensAt: true,
        closesAt: true,
        isClosed: true,
      },
    }),
  ]);
  if (!user?.workerProfile) notFound();
  const worker = user.workerProfile;
  const adminBase = adminPath(context.business.slug, location.slug);
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Raspored i dostupnost
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pregledajte smjene te uredite uobičajene pauze i odsutnosti za{" "}
            {user.name ?? "ovog djelatnika"}. Smjene se uređuju u Planeru
            smjena.
          </p>
        </div>
        <Button
          variant="outline"
          className="w-full shrink-0 sm:w-auto"
          render={
            <Link href={`${adminBase}/odsutnosti?workerId=${worker.id}`} />
          }
          nativeButton={false}
        >
          <CalendarRange /> Pregled svih odsutnosti
        </Button>
      </div>
      <WorkerLocationPicker choices={choices} activeId={location.id} />
      <WorkerScheduleEditor
        key={location.id}
        locationId={location.id}
        plannerHref={`${adminBase}/smjene`}
        plannerManaged
        openingHours={openingHours}
        initialWorker={{
          id: worker.id,
          name: user.name ?? `Djelatnik ${worker.id}`,
          shifts: worker.shifts.map(
            ({
              dayOfWeek,
              startsAt,
              endsAt,
              shiftPresetId,
              effectiveFrom,
              effectiveTo,
              recurrenceKind,
              recurrenceInterval,
              recurrenceAnchor,
            }) => ({
              dayOfWeek,
              startsAt,
              endsAt,
              shiftPresetId,
              effectiveFrom: effectiveFrom?.toISOString().slice(0, 10) ?? "",
              effectiveTo: effectiveTo?.toISOString().slice(0, 10) ?? "",
              recurrenceKind,
              recurrenceInterval,
              recurrenceAnchor:
                recurrenceAnchor?.toISOString().slice(0, 10) ?? "",
            }),
          ),
          breaks: worker.breaks.map(
            ({ dayOfWeek, startsAt, endsAt, label }) => ({
              dayOfWeek,
              startsAt,
              endsAt,
              label: label ?? "",
            }),
          ),
          exceptions: worker.scheduleExceptions.map((entry) => ({
            type: entry.type,
            startsAt: entry.startsAt.toISOString(),
            endsAt: entry.endsAt.toISOString(),
            reason: entry.reason ?? "",
          })),
        }}
      />
    </div>
  );
}
