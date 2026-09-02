import { type Prisma } from "@prisma/client";

import { MINIMUM_ATTENDED_PHASE_MINUTES } from "./unattendedWindow.ts";

/**
 * Re-snapshot the service's "mjesto za međutermin" onto appointments that are
 * already in the book.
 *
 * Deliberately not marked `server-only`: `server-only` is a Next alias that bare
 * Node cannot resolve, and this function is the subject of the database suite.
 * It reaches no client bundle -- only the service route imports it, and Prisma
 * would fail loudly if it ever did.
 *
 * Deliberately opt-in and forward-only. Freeing part of sixty confirmed visits
 * changes a live schedule, so it never happens as a side effect of saving a
 * service, and history is never rewritten. Each row is measured by its own
 * length, so a worker whose duration differs simply keeps no window.
 *
 * Widening a window can never create a conflict; narrowing one can strand a
 * "međutermin" booked inside it, and the overlap trigger then rejects the whole
 * statement -- which is what the caller reports back rather than papering over.
 */
export async function applyUnattendedWindowToFutureAppointments(
  transaction: Prisma.TransactionClient,
  input: {
    businessId: string;
    serviceId: number;
    offsetMinutes: number;
    durationMinutes: number;
    now?: Date;
  },
): Promise<number> {
  const endOffsetMinutes = input.offsetMinutes + input.durationMinutes;
  const minimumVisitMinutes =
    endOffsetMinutes + MINIMUM_ATTENDED_PHASE_MINUTES;

  return transaction.$executeRaw`
    UPDATE "Appointment"
    SET
      "unattendedStartsAt" = CASE
        WHEN EXTRACT(EPOCH FROM ("endTime" - "startTime")) / 60 >= ${minimumVisitMinutes}::int
        THEN "startTime" + (${input.offsetMinutes}::int * INTERVAL '1 minute')
        ELSE NULL
      END,
      "unattendedEndsAt" = CASE
        WHEN EXTRACT(EPOCH FROM ("endTime" - "startTime")) / 60 >= ${minimumVisitMinutes}::int
        THEN "startTime" + (${endOffsetMinutes}::int * INTERVAL '1 minute')
        ELSE NULL
      END
    WHERE "businessId" = ${input.businessId}
      AND "serviceId" = ${input.serviceId}
      AND "startTime" > ${input.now ?? new Date()}
      AND "status" IN ('pending', 'confirmed', 'checked_in', 'in_progress')
  `;
}
