import { notFound } from "next/navigation";
import Link from "next/link";
import { PageContainer } from "~/components/admin/page/PageContainer";
import { PersonAvatar } from "~/components/admin/page/PersonAvatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { adminPath } from "~/lib/admin/routes";
import { WorkerDetailNav } from "~/components/admin/WorkerDetailNav";
import {
  getWorkerSummary,
  resolveWorkerTabLocation,
} from "~/lib/admin/getWorkerDetail";
import { getDashboardPageContext } from "~/lib/location/context";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { ImageUploadDialog } from "~/components/ui/image-upload-dialog";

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
  // In "Sve lokacije" the tabs act on one of the worker's own locations.
  const { location } = await resolveWorkerTabLocation(context, userId);
  const resource = {
    businessId: context.business.id,
    locationId: location?.id,
  };
  const canManageProfile =
    !!location &&
    hasPermission(context.actor, PERMISSIONS.WORKERS_MANAGE, resource) &&
    (context.actor.businessRole === "OWNER" || !targetIsElevated);
  return (
    <PageContainer>
      <header className="flex flex-wrap items-center gap-4">
        {canManageProfile ? (
          <ImageUploadDialog
            kind="workerAvatar"
            targetId={worker.workerProfile.id}
            currentUrl={worker.image}
            title="Fotografija djelatnika"
            previewClassName="rounded-full"
          >
            <button
              type="button"
              className="rounded-full"
              aria-label="Promijeni fotografiju"
            >
              <PersonAvatar
                name={worker.name}
                image={worker.image}
                color={worker.workerProfile.color}
                className="size-14 text-lg"
              />
            </button>
          </ImageUploadDialog>
        ) : (
          <PersonAvatar
            name={worker.name}
            image={worker.image}
            color={worker.workerProfile.color}
            className="size-14 text-lg"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Tim › Djelatnici
          </p>
          <h1 className="mt-0.5 truncate text-2xl font-semibold tracking-tight">
            {worker.name ?? "Neimenovani djelatnik"}
          </h1>
          {/* Separate chips rather than "·" runs: a run wraps into stray dots
              on a phone, and the e-mail must break as a whole, not mid-word. */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
            <Badge variant="neutral">{roleLabel}</Badge>
            {worker.workerProfile.color && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: worker.workerProfile.color }}
                />
                Boja u kalendaru
              </span>
            )}
            <span className="max-w-full truncate [overflow-wrap:normal]">
              {worker.email ?? "E-mail nije unesen"}
            </span>
          </div>
        </div>
        {canManageProfile && (
          <Button
            variant="outline"
            className="max-sm:w-full"
            render={
              <Link
                href={adminPath(
                  context.business.slug,
                  context.activeLocation?.slug ?? "all",
                  `djelatnici/${userId}/profil`,
                )}
              />
            }
            nativeButton={false}
          >
            Uredi profil
          </Button>
        )}
      </header>
      <WorkerDetailNav
        userId={userId}
        canManageProfile={canManageProfile}
        canManageSchedule={
          !!location &&
          hasPermission(context.actor, PERMISSIONS.SCHEDULES_MANAGE, resource)
        }
      />
      <main className="min-w-0">{children}</main>
    </PageContainer>
  );
};

export default UserLayout;
