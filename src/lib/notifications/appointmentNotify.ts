/**
 * Client-side call to the one endpoint that sends a client-facing appointment
 * e-mail on purpose. Throws with the server's message so the task centre can
 * show it verbatim.
 */

type ChangeOverride = {
  startTime: string;
  endTime: string;
  serviceName: string;
  workerName: string;
};

export type AppointmentNotification =
  | { template: "CANCELLED"; reason?: string }
  | { template: "CHANGED"; mode: "CURRENT" }
  | { template: "CHANGED"; mode: "CUSTOM"; override: ChangeOverride };

export async function sendAppointmentNotification(
  appointmentId: string,
  notification: AppointmentNotification,
) {
  const response = await fetch("/api/admin/appointments/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appointmentId, ...notification }),
  });
  const body = (await response.json()) as { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? "Slanje obavijesti nije uspjelo.");
  }
}

export type AppointmentRecipient = {
  recipientEmail: string | null;
  customerName: string;
};

export async function loadAppointmentRecipient(
  appointmentId: string,
  signal?: AbortSignal,
): Promise<AppointmentRecipient> {
  const response = await fetch(
    `/api/admin/appointments/notify?appointmentId=${encodeURIComponent(appointmentId)}`,
    { signal },
  );
  const body = (await response.json()) as AppointmentRecipient & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(body.error ?? "Podaci o terminu nisu dostupni.");
  }
  return body;
}
