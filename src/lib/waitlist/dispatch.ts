import {
  reportNotification,
  sendWaitlistClosedNotification,
  sendWaitlistOfferNotification,
} from "../email/notifications.ts";
import type { WaitlistDispatch } from "./engine.ts";

/**
 * Sends what a waiting-list run produced.
 *
 * Kept apart from the engine so the engine stays pure database work: usable
 * from a sweep, a route handler and a test without any of them needing an
 * e-mail provider.
 */
export async function sendWaitlistDispatches(dispatches: WaitlistDispatch[]) {
  if (dispatches.length === 0) return { sent: 0 };
  const results = await Promise.all(
    dispatches.map((dispatch) =>
      dispatch.kind === "OFFER"
        ? reportNotification(
            "waitlist offer",
            sendWaitlistOfferNotification(dispatch.offerId, dispatch.token),
          )
        : reportNotification(
            "waitlist closed",
            sendWaitlistClosedNotification(dispatch.entryId, dispatch.reason),
          ),
    ),
  );
  return { sent: results.filter((result) => result.sent).length };
}
