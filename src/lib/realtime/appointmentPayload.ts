export type AppointmentRealtimeAction =
  | "created"
  | "updated"
  | "deleted"
  | "invalidate";

export interface AppointmentRealtimeChange<TAppointment = unknown> {
  revision: string;
  changedAt: string;
  action: AppointmentRealtimeAction;
  appointmentId?: string;
  appointment?: TAppointment;
  deletedAppointmentIds?: string[];
  clientMutationId?: string;
  sourceClientId?: string;
}

export type AppointmentRealtimeChangeInput<TAppointment = unknown> = Omit<
  AppointmentRealtimeChange<TAppointment>,
  "revision" | "changedAt"
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseAppointmentRealtimeChange<TAppointment = unknown>(
  message: unknown,
): AppointmentRealtimeChange<TAppointment> | null {
  if (!isRecord(message)) return null;

  const candidate = isRecord(message.payload) ? message.payload : message;
  if (
    typeof candidate.revision !== "string" ||
    typeof candidate.changedAt !== "string" ||
    !["created", "updated", "deleted", "invalidate"].includes(
      String(candidate.action),
    )
  ) {
    return null;
  }

  return candidate as unknown as AppointmentRealtimeChange<TAppointment>;
}

export function isAppointmentRealtimeSelfEcho(
  change: AppointmentRealtimeChange,
  clientId: string,
) {
  return Boolean(change.clientMutationId && change.sourceClientId === clientId);
}
