import { notFound } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { WorkerDetailNav } from "~/components/admin/WorkerDetailNav";
import { getWorkerSummary } from "~/lib/admin/getWorkerDetail";
import { getDashboardPageContext } from "~/lib/location/context";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { ImageUploadDialog } from "~/components/ui/image-upload-dialog";
import { EditIcon } from "lucide-react";

const UserLayout = async ({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ userId: string }>;
}) => {
  const { userId } = await params;
  const context = await getDashboardPageContext();
  const worker = await getWorkerSummary(
    context.business.id,
    userId,
    context.activeLocation?.id,
  );
  if (!worker?.workerProfile) notFound();
  const mayViewTarget =
    context.actor.userId === userId ||
    hasPermission(context.actor, PERMISSIONS.WORKERS_VIEW, {
      businessId: context.business.id,
      locationId: context.activeLocation?.id,
    });
  if (!mayViewTarget) notFound();
  const membership = worker.memberships[0];
  const roleLabel =
    membership?.businessRole === "OWNER"
      ? "Vlasnik poslovanja"
      : membership?.locationMemberships.some(
            (entry) => entry.role === "MANAGER",
          )
        ? "Voditelj lokacije"
        : "Djelatnik";
  const targetIsElevated =
    membership?.businessRole === "OWNER" ||
    membership?.locationMemberships.some((entry) => entry.role === "MANAGER");
  const resource = {
    businessId: context.business.id,
    locationId: context.activeLocation?.id,
  };
  const canManageProfile =
    !!context.activeLocation &&
    hasPermission(context.actor, PERMISSIONS.WORKERS_MANAGE, resource) &&
    (context.actor.businessRole === "OWNER" || !targetIsElevated);
  const initials = (worker.name ?? "Djelatnik")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 pb-12">
      <header className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        {canManageProfile ? (
          <ImageUploadDialog
            kind="workerAvatar"
            targetId={worker.workerProfile.id}
            currentUrl={worker.image}
            title="Fotografija djelatnika"
            previewClassName="rounded-full"
          >
            <Avatar className="group size-14 shrink-0 border-2 border-background shadow hover:cursor-pointer sm:size-16">
              <div className="absolute left-0 top-0 flex h-full w-full items-center justify-center opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                <EditIcon className="h-6 w-6" stroke="white" />
              </div>
              <AvatarImage
                src={worker.image ?? undefined}
                alt={worker.name ?? "Djelatnik"}
              />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          </ImageUploadDialog>
        ) : (
          <Avatar className="size-14 shrink-0 border-2 border-background shadow sm:size-16">
            <AvatarImage
              src={worker.image ?? undefined}
              alt={worker.name ?? "Djelatnik"}
            />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary">Djelatnik</p>
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            {worker.name ?? "Neimenovani djelatnik"}
          </h1>
          <p className="truncate text-sm text-muted-foreground">
            {worker.email ?? "E-mail nije unesen"}
          </p>
        </div>
        <div className="w-fit shrink-0 rounded-full border px-3 py-1 text-xs font-medium">
          {roleLabel}
        </div>
      </header>
      <WorkerDetailNav
        userId={userId}
        canManageProfile={canManageProfile}
        canManageSchedule={
          !!context.activeLocation &&
          hasPermission(context.actor, PERMISSIONS.SCHEDULES_MANAGE, resource)
        }
      />
      <main className="min-w-0">{children}</main>
    </div>
  );
};

export default UserLayout;
