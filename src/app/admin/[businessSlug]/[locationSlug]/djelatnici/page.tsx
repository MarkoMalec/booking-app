import { PageContainer } from "~/components/admin/page/PageContainer";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { getWorkerTeamInfo } from "~/lib/admin/workerTeam";
import { getAllWorkers } from "~/lib/getAllWorkers";
import WorkersTable from "~/components/tables/workers/WorkersTable";
import AddWorkerDialog from "~/components/workers/AddWorkerDialog";
import { AddSelfAsWorkerButton } from "~/components/workers/AddSelfAsWorkerButton";
import { PendingInvitations } from "~/components/workers/PendingInvitations";
import { listWorkerInvitations } from "~/lib/workers/invitations";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { visibleWorkerWhere } from "~/lib/authorization/scopes";
import { getDashboardPageContext } from "~/lib/location/context";

const DjelatniciPage = async () => {
  const context = await getDashboardPageContext();
  const workers = await getAllWorkers(visibleWorkerWhere(context));
  const team = await getWorkerTeamInfo(context, workers);
  // Locations this actor may add workers to; the one being viewed comes first.
  const manageable = context.locations
    .filter((location) =>
      hasPermission(context.actor, PERMISSIONS.WORKERS_MANAGE, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    )
    .map(({ id, name }) => ({ id, name }));
  const defaultLocationId =
    manageable.find((location) => location.id === context.activeLocation?.id)
      ?.id ?? manageable[0]?.id;
  const canAddWorker = !!defaultLocationId;
  const invitations = canAddWorker
    ? await listWorkerInvitations(
        context.business.id,
        context.activeLocation
          ? [context.activeLocation.id]
          : manageable.map((location) => location.id),
      )
    : [];
  // The signed-in user cannot be added through the create form — their e-mail
  // already belongs to their own account — so they get a dedicated action until
  // they are a worker at this location.
  const canAddSelf =
    canAddWorker &&
    defaultLocationId === context.activeLocation?.id &&
    !workers.some((worker) => worker.user.id === context.actor.userId);

  return (
    <PageContainer>
      <PageHeader
        destination="workers"
        description="Tko radi na ovoj lokaciji. Otvorite djelatnika za profil, usluge i raspored."
        actions={
          canAddWorker && (
            <>
              {canAddSelf && <AddSelfAsWorkerButton />}
              <AddWorkerDialog
                locations={manageable}
                defaultLocationId={defaultLocationId}
              />
            </>
          )
        }
      />
      <PendingInvitations
        invitations={invitations}
        showLocation={!context.activeLocation}
      />
      <WorkersTable workers={workers} team={team} />
    </PageContainer>
  );
};

export default DjelatniciPage;
