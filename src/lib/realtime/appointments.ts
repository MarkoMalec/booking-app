import "server-only";

import { createHmac, randomUUID } from "node:crypto";
import { env } from "~/env";
import { APPOINTMENT_REALTIME_EVENT } from "~/lib/realtime/constants";
import type { AppointmentRealtimeChangeInput } from "~/lib/realtime/appointmentPayload";

export function appointmentRealtimeTopic(locationId: string) {
  const secret = env.AUTH_SECRET;
  if (!secret) return null;

  const capability = createHmac("sha256", secret)
    .update(`appointment-realtime:${locationId}`)
    .digest("base64url")
    .slice(0, 32);

  return `appointments-${capability}`;
}

export function appointmentRealtimeTopics(locationIds: readonly string[]) {
  return [
    ...new Set(
      locationIds
        .map(appointmentRealtimeTopic)
        .filter((topic): topic is string => Boolean(topic)),
    ),
  ];
}

export async function broadcastAppointmentChange<TAppointment>(
  locationIds: readonly string[],
  change: AppointmentRealtimeChangeInput<TAppointment>,
) {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const topics = appointmentRealtimeTopics(locationIds);
  if (!supabaseUrl || !supabaseKey || topics.length === 0) return false;

  const payload = JSON.stringify({
    revision: randomUUID(),
    changedAt: new Date().toISOString(),
    ...change,
  });

  const responses = await Promise.allSettled(
    topics.map((topic) =>
      fetch(
        `${supabaseUrl.replace(/\/$/, "")}/realtime/v1/api/broadcast/${encodeURIComponent(topic)}/events/${APPOINTMENT_REALTIME_EVENT}`,
        {
          method: "POST",
          headers: {
            apikey: supabaseKey,
            "Content-Type": "application/json",
          },
          body: payload,
          cache: "no-store",
          signal: AbortSignal.timeout(2_000),
        },
      ),
    ),
  );

  return responses.every(
    (result) => result.status === "fulfilled" && result.value.ok,
  );
}

export function broadcastAppointmentInvalidation(
  locationIds: readonly string[],
) {
  return broadcastAppointmentChange(locationIds, { action: "invalidate" });
}
