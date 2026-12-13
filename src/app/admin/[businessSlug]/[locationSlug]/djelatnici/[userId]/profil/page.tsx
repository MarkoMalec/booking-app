import { notFound } from "next/navigation";
import { WorkerProfileEditor } from "~/components/admin/WorkerProfileEditor";
import {
  getWorkerSummary,
  resolveWorkerTabLocation,
} from "~/lib/admin/getWorkerDetail";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { normalizeHexColor } from "~/lib/colors";

export default async function ProfilTab({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const context = await getDashboardPageContext();
  // The profile is business-wide; the location only scopes the permission.
  const { location } = await resolveWorkerTabLocation(context, userId);
  if (!location) notFound();
  const canManage = hasPermission(context.actor, PERMISSIONS.WORKERS_MANAGE, {
    businessId: context.business.id,
    locationId: location.id,
  });
  if (!canManage) notFound();
  const user = await getWorkerSummary(context.business.id, userId, location.id);
  if (!user?.workerProfile) notFound();
  const targetMembership = user.memberships[0];
  if (
    context.actor.businessRole !== "OWNER" &&
    (targetMembership?.businessRole === "OWNER" ||
      targetMembership?.locationMemberships.some(
        (entry) => entry.role === "MANAGER",
      ))
  )
    notFound();
  return (
    <WorkerProfileEditor
      workerId={user.workerProfile.id}
      locationId={location.id}
      canRemoveFromLocation={!!context.activeLocation}
      canManageAccount={context.actor.businessRole === "OWNER"}
      initialValue={{
        name: user.name ?? "",
        email: user.email ?? "",
        phone: user.phone ?? "",
        bio: user.bio ?? "",
        color: normalizeHexColor(user.workerProfile.color, "#111827"),
        password: "",
      }}
    />
  );
}
