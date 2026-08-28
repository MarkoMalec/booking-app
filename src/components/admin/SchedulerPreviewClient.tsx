"use client";

import { useCallback, useRef, useState } from "react";
import {
  ResourceDirective,
  ResourcesDirective,
  Scheduler,
  ViewDirective,
  ViewsDirective,
  formatTime,
  type SchedulerAvailability,
  type SchedulerEvent,
  type SchedulerEventChange,
  type SchedulerEventEditRequest,
  type SchedulerId,
  type SchedulerResource,
  type SchedulerSlotSelection,
  type SchedulerVisibleRange,
} from "@sloth-scheduler/react";
import { fromZonedTime } from "date-fns-tz";
import { useAppointmentRealtime } from "~/lib/hooks/useAppointmentRealtime";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Na čekanju",
  CONFIRMED: "Potvrđeno",
  CHECKED_IN: "Klijent je stigao",
  IN_PROGRESS: "U tijeku",
  COMPLETED: "Završeno",
  CANCELLED_CLIENT: "Otkazao klijent",
  CANCELLED_SALON: "Otkazao salon",
  NO_SHOW: "Nije došao/la",
};

const CANCELLED_STATUSES = new Set(["CANCELLED_CLIENT", "CANCELLED_SALON"]);
const BLOCKING_STATUSES = new Set([
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
]);

interface AppointmentRecord {
  id: string;
  name: string;
  startTime: string | Date;
  endTime: string | Date;
  description?: string | null;
  phone?: string | null;
  email?: string | null;
  color?: string | null;
  dateCreated?: string | Date;
  status: string;
  userId?: string | null;
  clientId?: string | null;
  serviceId: number;
  workerId: number;
  locationId: string;
  price?: number | null;
  bookingId?: string | null;
  bookingSequence?: number | null;
  bookingSize?: number;
}

interface SchedulerPreviewClientProps {
  resourceWorkers: SchedulerResource[];
  initialEvents: SchedulerEvent<AppointmentRecord>[];
  services: Array<{
    id: SchedulerId;
    name: string;
    duration?: number;
    color?: string | null;
    resourceIds?: SchedulerId[];
    data?: unknown;
  }>;
  availability: SchedulerAvailability[];
  date: string;
  locationId: string | null;
  realtimeTopics: string[];
  canManageAppointments: boolean;
  allowEventOverlap: boolean;
  timeZone: string;
  slotDuration: number;
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  if (!response.ok) {
    throw new Error(payload?.error ?? "Zahtjev nije uspio.");
  }
  return payload as T;
}

export function SchedulerPreviewClient({
  resourceWorkers,
  initialEvents,
  services,
  availability,
  date,
  locationId,
  realtimeTopics,
  canManageAppointments,
  allowEventOverlap,
  timeZone,
  slotDuration,
}: SchedulerPreviewClientProps) {
  const [events, setEvents] =
    useState<SchedulerEvent<AppointmentRecord>[]>(initialEvents);
  const [schedulerAvailability, setSchedulerAvailability] =
    useState<SchedulerAvailability[]>(availability);
  const [activeDate, setActiveDate] = useState(date);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] =
    useState<SchedulerSlotSelection | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<SchedulerId | null>(
    null,
  );
  const visibleRangeRef = useRef({ from: date, to: date });
  const refreshVersionRef = useRef(0);
  const visibleRangeRefreshVersionRef = useRef(0);

  const appointmentToEvent = useCallback(
    (appointment: AppointmentRecord): SchedulerEvent<AppointmentRecord> => {
      const service = services.find(
        (candidate) => String(candidate.id) === String(appointment.serviceId),
      );
      const worker = resourceWorkers.find(
        (candidate) => String(candidate.id) === String(appointment.workerId),
      );
      return {
        id: appointment.id,
        resourceId: appointment.workerId,
        resourceValues: {
          resourceId: appointment.workerId,
          serviceId: appointment.serviceId,
        },
        title: appointment.name,
        subtitle: STATUS_LABELS[appointment.status] ?? appointment.status,
        start: new Date(appointment.startTime),
        end: new Date(appointment.endTime),
        color: service?.color ?? appointment.color ?? worker?.color,
        data: appointment,
      };
    },
    [resourceWorkers, services],
  );

  const refreshAppointments = useCallback(async () => {
    const requestVersion = ++refreshVersionRef.current;
    const { from, to } = visibleRangeRef.current;
    try {
      const response = await apiRequest<{ appointments: AppointmentRecord[] }>(
        `/api/admin/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      if (requestVersion !== refreshVersionRef.current) return;
      setEvents(
        response.appointments
          .filter((appointment) => !CANCELLED_STATUSES.has(appointment.status))
          .map(appointmentToEvent),
      );
      setLastSyncedAt(new Date());
      setBlockedMessage(null);
    } catch (error) {
      if (requestVersion !== refreshVersionRef.current) return;
      setBlockedMessage(
        error instanceof Error
          ? error.message
          : "Termini se trenutačno ne mogu osvježiti.",
      );
    }
  }, [appointmentToEvent]);

  const refreshVisibleRange = useCallback(async () => {
    const requestVersion = ++visibleRangeRefreshVersionRef.current;
    const { from, to } = visibleRangeRef.current;
    const query = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const [appointmentResponse, availabilityResponse] = await Promise.all([
        apiRequest<{ appointments: AppointmentRecord[] }>(
          `/api/admin/appointments?${query}`,
        ),
        apiRequest<{ availability: SchedulerAvailability[] }>(
          `/api/admin/scheduler-availability?${query}`,
        ),
      ]);
      if (requestVersion !== visibleRangeRefreshVersionRef.current) return;
      setEvents(
        appointmentResponse.appointments
          .filter((appointment) => !CANCELLED_STATUSES.has(appointment.status))
          .map(appointmentToEvent),
      );
      setSchedulerAvailability(availabilityResponse.availability);
      setLastSyncedAt(new Date());
      setBlockedMessage(null);
    } catch (error) {
      if (requestVersion !== visibleRangeRefreshVersionRef.current) return;
      setBlockedMessage(
        error instanceof Error
          ? error.message
          : "Podaci rasporeda trenutačno se ne mogu osvježiti.",
      );
    }
  }, [appointmentToEvent]);

  const realtimeStatus = useAppointmentRealtime({
    topics: realtimeTopics,
    onInvalidate: refreshAppointments,
  });

  const mutationPayload = (
    event: SchedulerEvent<AppointmentRecord>,
    update: {
      title?: string;
      resourceId?: SchedulerId;
      resourceValues?: Record<string, SchedulerId>;
      start?: Date;
      end?: Date;
      values?: Record<string, string | number | boolean | null>;
      allowOverlap?: boolean;
    } = {},
  ) => {
    const appointment = event.data;
    if (!appointment) {
      throw new Error("Terminu nedostaju podaci potrebni za spremanje.");
    }
    const workerId = Number(
      update.resourceValues?.resourceId ??
        update.resourceId ??
        event.resourceValues?.resourceId ??
        event.resourceId,
    );
    const serviceId = Number(
      update.resourceValues?.serviceId ?? event.resourceValues?.serviceId,
    );
    if (!Number.isInteger(workerId) || !Number.isInteger(serviceId)) {
      throw new Error("Djelatnik ili usluga nisu ispravno odabrani.");
    }
    const values = update.values ?? {};
    return {
      id: String(event.id),
      locationId: appointment.locationId ?? locationId ?? undefined,
      workerId,
      serviceId,
      startTime: (update.start ?? new Date(event.start)).toISOString(),
      endTime: (update.end ?? new Date(event.end)).toISOString(),
      name: update.title ?? appointment.name ?? event.title,
      phone: String(values.phone ?? appointment.phone ?? ""),
      email: String(values.email ?? appointment.email ?? ""),
      description: String(values.description ?? appointment.description ?? ""),
      status: String(values.status ?? appointment.status),
      allowOverlap: update.allowOverlap ?? false,
      ...(update.allowOverlap
        ? { overlapReason: "Manual scheduler overlap override" }
        : {}),
      ...(appointment.clientId ? { clientId: appointment.clientId } : {}),
    };
  };

  const hasAppointmentCollision = (
    eventId: SchedulerId | null,
    workerId: SchedulerId,
    start: Date,
    end: Date,
    status: string,
  ) =>
    BLOCKING_STATUSES.has(status) &&
    events.some((event) => {
      if (eventId != null && String(event.id) === String(eventId)) return false;
      if (!BLOCKING_STATUSES.has(event.data?.status ?? "PENDING")) return false;
      const candidateWorkerId =
        event.resourceValues?.resourceId ?? event.resourceId;
      return (
        String(candidateWorkerId) === String(workerId) &&
        new Date(event.start).getTime() < end.getTime() &&
        new Date(event.end).getTime() > start.getTime()
      );
    });

  const createAppointment = async (selection: SchedulerSlotSelection) => {
    if (!canManageAppointments || !locationId) return;
    const service = services.find(
      (candidate) =>
        String(candidate.id) ===
        String(selection.resourceValues?.serviceId ?? ""),
    );
    if (!service) {
      setBlockedMessage("Prvo odaberite uslugu.");
      return;
    }
    if (
      service.resourceIds &&
      !service.resourceIds.some(
        (resourceId) => String(resourceId) === String(selection.resourceId),
      )
    ) {
      setBlockedMessage("Odabrani djelatnik ne pruža ovu uslugu.");
      return;
    }

    try {
      const start = fromZonedTime(
        `${selection.date}T${selection.startTime}:00`,
        timeZone,
      );
      const end = fromZonedTime(
        `${selection.date}T${selection.endTime}:00`,
        timeZone,
      );
      const overlapRequested =
        allowEventOverlap &&
        hasAppointmentCollision(
          null,
          selection.resourceId,
          start,
          end,
          "PENDING",
        );
      await apiRequest<AppointmentRecord>("/api/appointments/create", {
        method: "POST",
        body: JSON.stringify({
          locationId,
          workerId: Number(selection.resourceId),
          serviceId: Number(service.id),
          startTime: start.toISOString(),
          name: "Novi termin",
          phone: "",
          email: "",
          description: "",
          allowOverlap: overlapRequested,
          ...(overlapRequested
            ? { overlapReason: "Manual scheduler overlap override" }
            : {}),
        }),
      });
      setSelectedSlot(null);
      setBlockedMessage(null);
      await refreshAppointments();
    } catch (error) {
      setBlockedMessage(
        error instanceof Error ? error.message : "Termin nije moguće stvoriti.",
      );
    }
  };

  const applyEventChange = async (
    change: SchedulerEventChange<AppointmentRecord>,
  ) => {
    if (!canManageAppointments) return;
    const start = fromZonedTime(
      `${change.date}T${change.startTime}:00`,
      timeZone,
    );
    const end = fromZonedTime(`${change.date}T${change.endTime}:00`, timeZone);
    const optimisticEvent: SchedulerEvent<AppointmentRecord> = {
      ...change.event,
      resourceId: change.resourceValues?.resourceId ?? change.resourceId,
      resourceValues: change.resourceValues ?? change.event.resourceValues,
      start,
      end,
    };
    setEvents((current) =>
      current.map((event) =>
        String(event.id) === String(change.event.id) ? optimisticEvent : event,
      ),
    );
    setBlockedMessage(null);
    const targetWorkerId =
      change.resourceValues?.resourceId ?? change.resourceId;
    const overlapRequested =
      allowEventOverlap &&
      hasAppointmentCollision(
        change.event.id,
        targetWorkerId,
        start,
        end,
        change.event.data?.status ?? "PENDING",
      );

    try {
      await apiRequest<AppointmentRecord>("/api/appointments/modify", {
        method: "PATCH",
        body: JSON.stringify(
          mutationPayload(change.event, {
            resourceId: change.resourceId,
            resourceValues: change.resourceValues,
            start,
            end,
            allowOverlap: overlapRequested,
          }),
        ),
      });
      await refreshAppointments();
    } catch (error) {
      setBlockedMessage(
        error instanceof Error
          ? error.message
          : "Promjenu termina nije moguće spremiti.",
      );
      await refreshAppointments();
    }
  };

  const applyEventEdit = async (
    request: SchedulerEventEditRequest<AppointmentRecord>,
  ) => {
    if (!canManageAppointments) return;
    const start = fromZonedTime(
      `${request.startDate}T${request.startTime}:00`,
      timeZone,
    );
    const end = fromZonedTime(
      `${request.endDate}T${request.endTime}:00`,
      timeZone,
    );
    const targetWorkerId =
      request.resourceValues.resourceId ??
      request.resourceId ??
      request.event.resourceId;
    const previousStatus = request.event.data?.status ?? "PENDING";
    const targetStatus = String(request.values.status ?? previousStatus);
    const timeOrWorkerChanged =
      String(targetWorkerId) !==
        String(
          request.event.resourceValues?.resourceId ?? request.event.resourceId,
        ) ||
      start.getTime() !== new Date(request.event.start).getTime() ||
      end.getTime() !== new Date(request.event.end).getTime();
    const becomesBlocking =
      !BLOCKING_STATUSES.has(previousStatus) &&
      BLOCKING_STATUSES.has(targetStatus);
    const overlapRequested =
      allowEventOverlap &&
      (timeOrWorkerChanged || becomesBlocking) &&
      targetWorkerId != null &&
      hasAppointmentCollision(
        request.event.id,
        targetWorkerId,
        start,
        end,
        targetStatus,
      );
    try {
      await apiRequest<AppointmentRecord>("/api/appointments/modify", {
        method: "PATCH",
        body: JSON.stringify(
          mutationPayload(request.event, {
            title: request.title,
            resourceId: request.resourceId,
            resourceValues: request.resourceValues,
            start,
            end,
            values: request.values,
            allowOverlap: overlapRequested,
          }),
        ),
      });
      await refreshAppointments();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Promjenu termina nije moguće spremiti.";
      setBlockedMessage(message);
      throw new Error(message);
    }
  };

  const deleteAppointment = async (
    event: SchedulerEvent<AppointmentRecord>,
  ) => {
    if (!canManageAppointments) return;
    setEvents((current) =>
      current.filter((candidate) => String(candidate.id) !== String(event.id)),
    );
    try {
      await apiRequest("/api/appointments/delete", {
        method: "DELETE",
        body: JSON.stringify({ id: String(event.id) }),
      });
      setSelectedEventId(null);
      await refreshAppointments();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Termin nije moguće obrisati.";
      setBlockedMessage(message);
      await refreshAppointments();
      throw new Error(message);
    }
  };

  const handleVisibleRangeChange = (range: SchedulerVisibleRange) => {
    visibleRangeRef.current = { from: range.startDate, to: range.endDate };
    refreshVersionRef.current += 1;
    void refreshVisibleRange();
  };

  const realtimePresentation = {
    connected: {
      label: "Supabase Realtime · uživo",
      dot: "bg-emerald-500",
    },
    connecting: {
      label: "Supabase Realtime · povezivanje…",
      dot: "bg-amber-500",
    },
    reconnecting: {
      label: "Supabase Realtime · ponovno povezivanje…",
      dot: "bg-amber-500",
    },
    error: {
      label: "Supabase Realtime · veza nije dostupna",
      dot: "bg-destructive",
    },
    disabled: {
      label: "Supabase Realtime nije konfiguriran",
      dot: "bg-muted-foreground",
    },
  }[realtimeStatus];

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border bg-card px-3 py-2 text-xs">
        <span
          className="inline-flex items-center gap-2 font-medium"
          aria-live="polite"
        >
          <span
            className={`size-2 rounded-full ${realtimePresentation.dot}`}
            aria-hidden="true"
          />
          {realtimePresentation.label}
        </span>
        {lastSyncedAt ? (
          <span className="text-muted-foreground">
            Zadnje osvježavanje {lastSyncedAt.toLocaleTimeString("hr-HR")}
          </span>
        ) : null}
        {blockedMessage ? (
          <span className="font-medium text-destructive">{blockedMessage}</span>
        ) : null}
      </div>

      <Scheduler
        events={events}
        availability={schedulerAvailability}
        date={activeDate}
        onDateChange={setActiveDate}
        onVisibleRangeChange={handleVisibleRangeChange}
        defaultView="day"
        firstDayOfWeek={1}
        persistenceKey="booking-app:scheduler-preview:view"
        todayLabel="Danas"
        previousLabel="Prethodno razdoblje"
        nextLabel="Sljedeće razdoblje"
        startTime="00:00"
        endTime="23:59"
        slotDuration={slotDuration}
        hourHeight={150}
        resourceMinWidth={100}
        minContentWidth={375}
        height="min(88vh, 1020px)"
        initialScrollTime={7}
        locale="hr-HR"
        timeZone={timeZone}
        eventLayout="stack"
        allowSelection={canManageAppointments}
        allowEventCreation={canManageAppointments}
        allowEventDrag={canManageAppointments}
        allowEventResize={canManageAppointments}
        allowEventOverlap={allowEventOverlap}
        eventContextMenu={
          canManageAppointments ? { longPressDelay: 500 } : false
        }
        eventEditor={
          canManageAppointments
            ? {
                resourceFieldMode: "separate",
                mode: "auto",
                placement: "right",
                labels: {
                  title: "Uredi termin",
                  edit: "Uredi",
                  name: "Ime",
                  resource: "Djelatnik i usluga",
                  start: "Početak",
                  end: "Završetak",
                  save: "Spremi",
                  delete: "Obriši",
                  deleteConfirm:
                    "Obrisati ovaj termin? Ova se radnja ne može poništiti.",
                  confirmDelete: "Da, obriši",
                  keepEvent: "Zadrži termin",
                  cancel: "Odustani",
                  close: "Zatvori uređivanje",
                  invalidRange: "Završetak mora biti nakon početka.",
                  required: "Ispunite sva obavezna polja.",
                },
                fields: [
                  {
                    name: "phone",
                    label: "Telefon",
                    type: "tel",
                  },
                  {
                    name: "email",
                    label: "E-mail",
                    type: "email",
                  },
                  {
                    name: "description",
                    label: "Napomena",
                    type: "textarea",
                    placeholder: "Dodatna napomena o terminu…",
                  },
                  {
                    name: "status",
                    label: "Status",
                    type: "select",
                    options: Object.entries(STATUS_LABELS).map(
                      ([value, label]) => ({ value, label }),
                    ),
                  },
                ],
              }
            : false
        }
        snapDuration={slotDuration}
        minimumEventDuration={slotDuration}
        selectedSlot={selectedSlot}
        selectedEventId={selectedEventId}
        onSlotSelect={setSelectedSlot}
        onEventSelect={(event) => setSelectedEventId(event?.id ?? null)}
        onEventCreate={(selection) => void createAppointment(selection)}
        onEventChange={(change) => void applyEventChange(change)}
        onEventEdit={applyEventEdit}
        onEventDelete={deleteAppointment}
        onAvailabilityViolation={({ blockingSegments }) =>
          setBlockedMessage(
            blockingSegments[0]?.source?.reason ??
              blockingSegments[0]?.source?.label ??
              "Odabrano vrijeme nije dostupno.",
          )
        }
        validateEventChange={(change) => {
          const service = services.find(
            (candidate) =>
              String(candidate.id) ===
              String(
                change.resourceValues?.serviceId ??
                  change.event.resourceValues?.serviceId ??
                  "",
              ),
          );
          return !service?.resourceIds ||
            service.resourceIds.some(
              (resourceId) => String(resourceId) === String(change.resourceId),
            )
            ? true
            : {
                valid: false,
                reason: "Odabrani djelatnik ne pruža ovu uslugu.",
              };
        }}
        renderSelection={({ selection }) => (
          <span>
            {selection.startTime}–{selection.endTime}
          </span>
        )}
        renderResize={({ event, change, validation }) => (
          <div aria-invalid={!validation.valid}>
            <strong>{event.title}</strong> {validation.valid ? "→" : "×"}{" "}
            {change.startTime} - {change.endTime}
          </div>
        )}
        renderEvent={({ event, resourcePath, isSelected }) => {
          const assignedService = resourcePath.find(
            (entry) => entry.field === "serviceId",
          )?.resource;
          return (
            <div className="grid min-w-0 gap-1">
              <span className="text-[11px] font-semibold opacity-80">
                {formatTime(event.start, {
                  locale: "hr-HR",
                  timeZone,
                  hour12: false,
                })}
                {isSelected ? " · odabrano" : ""}
              </span>
              <strong className="truncate text-[13px]">{event.title}</strong>
              {assignedService ? (
                <span className="truncate text-[10px] font-medium opacity-70">
                  {assignedService.name}
                </span>
              ) : null}
              {event.subtitle ? (
                <span className="truncate text-[11px] opacity-70">
                  {event.subtitle}
                </span>
              ) : null}
            </div>
          );
        }}
        ariaLabel="Raspored termina"
      >
        <ResourcesDirective>
          <ResourceDirective
            name="workers"
            field="resourceId"
            title="Djelatnik"
            dataSource={resourceWorkers}
            idField="id"
            textField="name"
            colorField="color"
            avatarField="avatarUrl"
            separators={{ width: "3px", color: "#111827a9" }}
          />
          <ResourceDirective
            name="offerings"
            field="serviceId"
            title="Usluga"
            dataSource={services}
            idField="id"
            textField="name"
            colorField="color"
            groupIDField="resourceIds"
            durationField="duration"
          />
        </ResourcesDirective>
        <ViewsDirective>
          <ViewDirective option="Day" label="Dan" />
          <ViewDirective option="Week" label="Tjedan" />
          <ViewDirective option="TimelineDay" label="Dan vremenske trake" />
          <ViewDirective option="TimelineWeek" label="Tjedan vremenske trake" />
        </ViewsDirective>
      </Scheduler>
    </div>
  );
}
