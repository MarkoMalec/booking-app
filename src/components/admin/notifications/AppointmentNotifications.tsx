"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { CancelAppointmentDialog } from "./CancelAppointmentDialog";
import { NotifyClientChangeDialog } from "./NotifyClientChangeDialog";

/**
 * One place owns every "should the client hear about this?" dialog.
 *
 * Mount `AppointmentNotificationProvider` once in the admin layout, then wire
 * any button anywhere with the hook:
 *
 *   const { confirmCancel, notifyChange } = useAppointmentNotifications();
 *
 *   <Button onClick={() => notifyChange({ appointmentId })}>Obavijesti klijenta</Button>
 *
 *   <Button onClick={() => confirmCancel({
 *     appointmentId,
 *     onConfirm: () => deleteAppointment(),
 *   })}>Otkaži</Button>
 *
 * `confirmCancel` only asks the question and performs its own cancellation
 * e-mail — the caller still runs its own delete, so optimistic scheduler state
 * and page refreshes stay where they are. Callers never send the e-mail
 * themselves: it leaves as a tracked task the staff member watches finish.
 */

export type CancelRequest = {
  appointmentId: string;
  /** Optional one-line description of the appointment being cancelled. */
  summary?: string;
  onConfirm: () => void | Promise<void>;
};

export type NotifyChangeRequest = {
  appointmentId: string;
  /** Called once the e-mail has been handed to the task centre. */
  onSent?: () => void;
};

type AppointmentNotificationApi = {
  confirmCancel: (request: CancelRequest) => void;
  notifyChange: (request: NotifyChangeRequest) => void;
};

const AppointmentNotificationContext =
  createContext<AppointmentNotificationApi | null>(null);

export function AppointmentNotificationProvider({
  notifyOnCancelByDefault,
  children,
}: {
  /** `BusinessSettings.emailAutomation.notifyOnCancelByDefault`. */
  notifyOnCancelByDefault: boolean;
  children: React.ReactNode;
}) {
  const [cancelRequest, setCancelRequest] = useState<CancelRequest | null>(
    null,
  );
  const [changeRequest, setChangeRequest] =
    useState<NotifyChangeRequest | null>(null);

  const api = useMemo<AppointmentNotificationApi>(
    () => ({
      confirmCancel: setCancelRequest,
      notifyChange: setChangeRequest,
    }),
    [],
  );

  return (
    <AppointmentNotificationContext.Provider value={api}>
      {children}
      <CancelAppointmentDialog
        request={cancelRequest}
        notifyByDefault={notifyOnCancelByDefault}
        onClose={() => setCancelRequest(null)}
      />
      <NotifyClientChangeDialog
        request={changeRequest}
        onClose={() => setChangeRequest(null)}
      />
    </AppointmentNotificationContext.Provider>
  );
}

export function useAppointmentNotifications(): AppointmentNotificationApi {
  const api = useContext(AppointmentNotificationContext);
  if (!api) {
    throw new Error(
      "useAppointmentNotifications requires <AppointmentNotificationProvider>.",
    );
  }
  return api;
}
