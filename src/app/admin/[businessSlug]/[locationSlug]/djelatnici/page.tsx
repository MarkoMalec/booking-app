import { getAllWorkers } from "~/lib/getAllWorkers";
import WorkersTable from "~/components/tables/workers/WorkersTable";
import AddWorkerDialog from "~/components/workers/AddWorkerDialog";
import { AddSelfAsWorkerButton } from "~/components/workers/AddSelfAsWorkerButton";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { visibleWorkerWhere } from "~/lib/authorization/scopes";
import { getDashboardPageContext } from "~/lib/location/context";

const DjelatniciPage = async () => {
  const context = await getDashboardPageContext();
  const workers = await getAllWorkers(visibleWorkerWhere(context));
  const canAddWorker =
    !!context.activeLocation &&
    hasPermission(context.actor, PERMISSIONS.WORKERS_MANAGE, {
      businessId: context.business.id,
      locationId: context.activeLocation.id,
    });
  // The signed-in user cannot be added through the create form — their e-mail
  // already belongs to their own account — so they get a dedicated action until
  // they are a worker at this location.
  const canAddSelf =
    canAddWorker &&
    !workers.some((worker) => worker.user.id === context.actor.userId);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Tim</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Djelatnici
          </h1>
          <p className="mt-2 text-muted-foreground">
            Upravljajte profilima, uslugama, individualnim trajanjem i
            rasporedom svakog člana tima.
          </p>
        </div>
        {canAddWorker && (
          <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
            {canAddSelf && <AddSelfAsWorkerButton />}
            <AddWorkerDialog />
          </div>
        )}
      </div>
      {!context.activeLocation && (
        <p className="rounded-xl border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          Prikazujete djelatnike sa svih lokacija. Odaberite lokaciju za
          dodavanje ili uređivanje operativnih podataka djelatnika.
        </p>
      )}
      <WorkersTable workers={workers} canManage={canAddWorker} />
    </div>
  );
};

export default DjelatniciPage;
