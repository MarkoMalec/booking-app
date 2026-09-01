import { NotificationFailureList } from "~/components/admin/notifications/NotificationFailureList";
import { getDashboardPageContext } from "~/lib/location/context";
import { activeNotificationLocationIds } from "~/lib/notifications/access";
import {
  listNotificationFailures,
  markNotificationFailuresSeen,
} from "~/lib/notifications/failures";

export default async function NotificationFailuresPage() {
  const context = await getDashboardPageContext();
  const locationIds = activeNotificationLocationIds(context);

  if (locationIds.length === 0) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">Nemate pristup obavijestima</h1>
        <p className="mt-2 text-muted-foreground">
          Neisporučene obavijesti vidi osoblje koje vidi sve termine lokacije.
        </p>
      </div>
    );
  }

  const failures = await listNotificationFailures(
    context.business.id,
    locationIds,
  );
  // Reading the page is what clears the sidebar badge; the rows themselves
  // stay until the message gets through or is pruned.
  await markNotificationFailuresSeen(context.business.id, locationIds);

  return (
    <NotificationFailureList
      showLocation={context.locations.length > 1 && !context.activeLocation}
      failures={failures.map((failure) => ({
        id: failure.id,
        kind: failure.kind,
        recipient: failure.recipient,
        reason: failure.reason,
        detail: failure.detail,
        attempts: failure.attempts,
        retryable: failure.retryable,
        locationName: failure.location.name,
        lastAttemptAt: failure.lastAttemptAt.toISOString(),
        nextAttemptAt: failure.nextAttemptAt?.toISOString() ?? null,
      }))}
    />
  );
}

export const dynamic = "force-dynamic";
