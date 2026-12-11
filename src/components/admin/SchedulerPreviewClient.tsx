"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ResourceDirective,
  ResourcesDirective,
  Scheduler,
  ViewDirective,
  ViewsDirective,
  formatTime,
  formatWallClockMinute,
  getZonedDateParts,
  type SchedulerAvailability,
  type SchedulerEvent,
  type SchedulerEventChange,
  type SchedulerEventEditRequest,
  type SchedulerEventEditorFieldRenderArgs,
  type SchedulerId,
  type SchedulerNotification,
  type SchedulerResource,
  type SchedulerSlotSelection,
  type SchedulerVisibleRange,
} from "@sloth-scheduler/react";
import { fromZonedTime } from "date-fns-tz";
import { useAppointmentNotifications } from "~/components/admin/notifications";
import {
  SchedulerClientCard,
  type SchedulerClientSelection,
} from "~/components/admin/clients/SchedulerClientCard";
import { useAppointmentRealtime } from "~/lib/hooks/useAppointmentRealtime";
import type { AppointmentRealtimeChange } from "~/lib/realtime/appointmentPayload";
import {
  applyPendingEventOverlays,
  mergeVersionedSnapshot,
  type PendingEventOverlay,
  upsertVersionedEvent,
} from "~/lib/scheduling/optimisticEventStore";
import { PerKeyMutationQueue } from "~/lib/scheduling/perKeyMutationQueue";
import { APPOINTMENT_STATUS_LABELS } from "~/lib/dashboard/labels";
import {
  resolveAppointmentStatus,
  SELECTABLE_APPOINTMENT_STATUSES,
} from "~/lib/scheduling/appointmentStatus";
import { occupiedIntervals } from "~/lib/scheduling/unattendedWindow";

const CANCELLED_STATUSES = new Set(["CANCELLED_CLIENT", "CANCELLED_SALON"]);
const BLOCKING_STATUSES = new Set([
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
]);

// Otvori raspored malo prije trenutnog vremena kako bi termini u tijeku
// ostali vidljivi (60 = jedan sat, 120 = dva sata).
const SCROLL_LEAD_MINUTES = 60;

interface AppointmentRecord {
  id: string;
  name: string;
  startTime: string | Date;
  endTime: string | Date;
  /** The stretch this appointment leaves its worker free for a međutermin. */
  unattendedStartsAt?: string | Date | null;
  unattendedEndsAt?: string | Date | null;
  description?: string | null;
  phone?: string | null;
  email?: string | null;
  color?: string | null;
  dateCreated?: string | Date;
  updatedAt?: string | Date;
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
  /**
   * Services that have been retired. They are not bookable, so they never join
   * the catalog the editor offers -- they exist only so the visits booked
   * before the service was retired still have a column to render in.
   */
  archivedServices: Array<{
    id: SchedulerId;
    name: string;
    duration?: number;
    color?: string | null;
  }>;
  availability: SchedulerAvailability[];
  date: string;
  locationId: string | null;
  realtimeTopics: string[];
  canManageAppointments: boolean;
  canViewClients: boolean;
  /** Whether this actor may deliberately double-book a worker. */
  allowEventOverlap: boolean;
  timeZone: string;
  slotDuration: number;
}

/**
 * Where an appointment would need its worker once moved or resized. The free
 * window travels with the event, and `occupiedIntervals` falls back to the whole
 * range whenever a resize leaves no room for it -- the rule the server applies.
 */
function shiftedOccupancy(
  record: AppointmentRecord | undefined,
  startTime: Date,
  endTime: Date,
) {
  if (!record?.unattendedStartsAt || !record.unattendedEndsAt) {
    return [{ start: startTime, end: endTime }];
  }
  const offset =
    new Date(record.unattendedStartsAt).getTime() -
    new Date(record.startTime).getTime();
  const length =
    new Date(record.unattendedEndsAt).getTime() -
    new Date(record.unattendedStartsAt).getTime();
  const unattendedStartsAt = new Date(startTime.getTime() + offset);
  return occupiedIntervals({
    startTime,
    endTime,
    unattendedStartsAt,
    unattendedEndsAt: new Date(unattendedStartsAt.getTime() + length),
  });
}

function movedOccupancy(
  change: SchedulerEventChange<AppointmentRecord>,
  timeZone: string,
) {
  const startTime = fromZonedTime(
    `${change.date}T${change.startTime}`,
    timeZone,
  );
  return shiftedOccupancy(
    change.event.data,
    startTime,
    new Date(
      startTime.getTime() + (change.endMinute - change.startMinute) * 60_000,
    ),
  );
}

/**
 * A međutermin shares another appointment's range on purpose, so the scheduler
 * lays events out in lanes and the conflict rule is applied here instead: the
 * drop is refused only when both appointments really need the worker at once.
 */
function occupancyOf(record: {
  startTime: string | Date;
  endTime: string | Date;
  unattendedStartsAt?: string | Date | null;
  unattendedEndsAt?: string | Date | null;
}) {
  return occupiedIntervals({
    startTime: new Date(record.startTime),
    endTime: new Date(record.endTime),
    unattendedStartsAt: record.unattendedStartsAt
      ? new Date(record.unattendedStartsAt)
      : null,
    unattendedEndsAt: record.unattendedEndsAt
      ? new Date(record.unattendedEndsAt)
      : null,
  });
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

function createMutationId() {
  return typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `mutation-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function SchedulerPreviewClient({
  resourceWorkers,
  initialEvents,
  services,
  archivedServices,
  availability,
  date,
  locationId,
  realtimeTopics,
  canManageAppointments,
  canViewClients,
  allowEventOverlap,
  timeZone,
  slotDuration,
}: SchedulerPreviewClientProps) {
  const { confirmCancel, notifyChange } = useAppointmentNotifications();
  const [serverEvents, setServerEvents] =
    useState<SchedulerEvent<AppointmentRecord>[]>(initialEvents);
  const [pendingEvents, setPendingEvents] = useState<
    Map<string, PendingEventOverlay<SchedulerEvent<AppointmentRecord>>>
  >(new Map());
  const [schedulerAvailability, setSchedulerAvailability] =
    useState<SchedulerAvailability[]>(availability);
  const [activeDate, setActiveDate] = useState(date);
  const [schedulerNotification, setSchedulerNotification] =
    useState<SchedulerNotification | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] =
    useState<SchedulerSlotSelection | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<SchedulerId | null>(
    null,
  );
  const visibleRangeRef = useRef({ from: date, to: date });
  const lastVisibleRangeKeyRef = useRef(`${date}|${date}`);
  const appointmentFetchVersionRef = useRef(0);
  const appointmentFetchControllerRef = useRef<AbortController | null>(null);
  const availabilityFetchVersionRef = useRef(0);
  const availabilityFetchControllerRef = useRef<AbortController | null>(null);
  const pendingEventsRef = useRef(pendingEvents);
  const eventMutationSequenceRef = useRef(new Map<string, number>());
  const eventMutationQueueRef = useRef(new PerKeyMutationQueue());
  const pendingCreationsRef = useRef(
    new Map<string, Promise<AppointmentRecord>>(),
  );
  const notificationSequenceRef = useRef(0);

  const showSchedulerNotification = useCallback(
    (
      message: string,
      type: NonNullable<SchedulerNotification["type"]> = "error",
    ) => {
      notificationSequenceRef.current += 1;
      setSchedulerNotification({
        id: `scheduler-notification-${notificationSequenceRef.current}`,
        message,
        type,
      });
    },
    [],
  );

  const handleSchedulerNotificationDismiss = useCallback(
    (notification: SchedulerNotification) => {
      setSchedulerNotification((current) =>
        current?.id === notification.id ? null : current,
      );
    },
    [],
  );

  /**
   * Both lists, because a visit on a retired service still has to be painted
   * the colour the server first rendered it in. Keyed rather than searched: the
   * server builds the same map, and the two must not be able to disagree --
   * when they did, an event flipped to its worker's colour the moment the first
   * range refresh replaced the server's events.
   *
   * Deliberately independent of which workers are booked, so it stays out of
   * the cycle `serviceResources` sits in.
   */
  const serviceColorById = useMemo(
    () =>
      new Map(
        [...services, ...archivedServices].map(
          (service) => [String(service.id), service.color] as const,
        ),
      ),
    [archivedServices, services],
  );

  const appointmentToEvent = useCallback(
    (appointment: AppointmentRecord): SchedulerEvent<AppointmentRecord> => {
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
        subtitle:
          APPOINTMENT_STATUS_LABELS[resolveAppointmentStatus(appointment)],
        start: new Date(appointment.startTime),
        end: new Date(appointment.endTime),
        color:
          serviceColorById.get(String(appointment.serviceId)) ??
          appointment.color ??
          worker?.color,
        data: appointment,
      };
    },
    [resourceWorkers, serviceColorById],
  );

  const eventVersion = useCallback(
    (event: SchedulerEvent<AppointmentRecord>) => {
      const value = event.data?.updatedAt;
      if (!value) return null;
      const version = new Date(value).getTime();
      return Number.isFinite(version) ? version : null;
    },
    [],
  );

  // "U tijeku" and "Završeno" are read off the clock, so the board has to move
  // on its own -- without this an event sits on "Potvrđeno" until something
  // else forces a render. Half a minute keeps the label within 30s of the
  // truth, which is below what anyone notices on an hour-long visit.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const events = useMemo(() => {
    const now = new Date(nowMs);
    return applyPendingEventOverlays(serverEvents, pendingEvents).map(
      (event) =>
        event.data
          ? {
              ...event,
              subtitle:
                APPOINTMENT_STATUS_LABELS[
                  resolveAppointmentStatus(event.data, now)
                ],
            }
          : event,
    );
  }, [nowMs, pendingEvents, serverEvents]);

  const setPendingEvent = useCallback(
    (
      eventId: string,
      overlay: PendingEventOverlay<SchedulerEvent<AppointmentRecord>> | null,
      expectedSequence?: number,
    ) => {
      const current = pendingEventsRef.current;
      if (
        expectedSequence !== undefined &&
        current.get(eventId)?.sequence !== expectedSequence
      ) {
        return;
      }
      const next = new Map(current);
      if (overlay) next.set(eventId, overlay);
      else next.delete(eventId);
      pendingEventsRef.current = next;
      setPendingEvents(next);
    },
    [],
  );

  const invalidateAppointmentFetch = useCallback(() => {
    appointmentFetchVersionRef.current += 1;
    appointmentFetchControllerRef.current?.abort();
    appointmentFetchControllerRef.current = null;
  }, []);

  const applyAppointmentSnapshot = useCallback(
    (appointments: AppointmentRecord[]) => {
      const incoming = appointments
        .filter((appointment) => !CANCELLED_STATUSES.has(appointment.status))
        .map(appointmentToEvent);
      setServerEvents((current) =>
        mergeVersionedSnapshot(current, incoming, eventVersion),
      );
    },
    [appointmentToEvent, eventVersion],
  );

  const mergeServerAppointment = useCallback(
    (appointment: AppointmentRecord) => {
      const eventId = String(appointment.id);
      setServerEvents((current) =>
        CANCELLED_STATUSES.has(appointment.status)
          ? current.filter((event) => String(event.id) !== eventId)
          : upsertVersionedEvent(
              current,
              appointmentToEvent(appointment),
              eventVersion,
            ),
      );
    },
    [appointmentToEvent, eventVersion],
  );

  const removeServerAppointments = useCallback((appointmentIds: string[]) => {
    const removed = new Set(appointmentIds.map(String));
    setServerEvents((current) =>
      current.filter((event) => !removed.has(String(event.id))),
    );
  }, []);

  const startAppointmentFetch = useCallback(() => {
    appointmentFetchControllerRef.current?.abort();
    const controller = new AbortController();
    appointmentFetchControllerRef.current = controller;
    return {
      controller,
      requestVersion: ++appointmentFetchVersionRef.current,
    };
  }, []);

  const startAvailabilityFetch = useCallback(() => {
    availabilityFetchControllerRef.current?.abort();
    const controller = new AbortController();
    availabilityFetchControllerRef.current = controller;
    return {
      controller,
      requestVersion: ++availabilityFetchVersionRef.current,
    };
  }, []);

  const refreshAppointments = useCallback(async () => {
    const { controller, requestVersion } = startAppointmentFetch();
    const { from, to } = visibleRangeRef.current;
    try {
      const response = await apiRequest<{ appointments: AppointmentRecord[] }>(
        `/api/admin/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { signal: controller.signal },
      );
      if (requestVersion !== appointmentFetchVersionRef.current) return;
      applyAppointmentSnapshot(response.appointments);
      setLastSyncedAt(new Date());
    } catch (error) {
      if (controller.signal.aborted) return;
      if (requestVersion !== appointmentFetchVersionRef.current) return;
      showSchedulerNotification(
        error instanceof Error
          ? error.message
          : "Termini se trenutačno ne mogu osvježiti.",
      );
    }
  }, [
    applyAppointmentSnapshot,
    showSchedulerNotification,
    startAppointmentFetch,
  ]);

  const refreshAvailability = useCallback(async () => {
    const { controller, requestVersion } = startAvailabilityFetch();
    const { from, to } = visibleRangeRef.current;
    const query = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const availabilityResponse = await apiRequest<{
        availability: SchedulerAvailability[];
      }>(`/api/admin/scheduler-availability?${query}`, {
        signal: controller.signal,
      });
      if (requestVersion !== availabilityFetchVersionRef.current) return;
      setSchedulerAvailability(availabilityResponse.availability);
      setLastSyncedAt(new Date());
    } catch (error) {
      if (controller.signal.aborted) return;
      if (requestVersion !== availabilityFetchVersionRef.current) return;
      showSchedulerNotification(
        error instanceof Error
          ? error.message
          : "Dostupnost se trenutačno ne može osvježiti.",
      );
    }
  }, [showSchedulerNotification, startAvailabilityFetch]);

  /**
   * The board places an event only where a worker x service column exists, so a
   * visit whose pair is missing has nowhere to render: it silently disappears,
   * and its editor offers no service at all. A pair goes missing whenever the
   * catalog moves on without the diary -- a service retired, or a worker taken
   * off one she still has visits for.
   *
   * So the columns are widened by what is actually booked in the range now
   * loaded: every visit gets the pair it needs, and nothing more. Columns
   * appear on exactly the days that need them, which is what stops a
   * long-retired service from cluttering the board forever.
   *
   * Only the board is widened. Creating a visit still reads the plain catalog,
   * so this never makes a worker bookable for something she does not offer --
   * it only lets the diary show what is already in it.
   */
  const serviceResources = useMemo(() => {
    const bookedWorkers = new Map<string, Set<SchedulerId>>();
    for (const event of events) {
      const serviceId = event.data?.serviceId;
      const workerId = event.data?.workerId;
      if (serviceId === undefined || workerId === undefined) continue;
      const workers = bookedWorkers.get(String(serviceId));
      if (workers) workers.add(workerId);
      else bookedWorkers.set(String(serviceId), new Set([workerId]));
    }
    if (bookedWorkers.size === 0) return services;

    const catalog = services.map((service) => {
      const booked = bookedWorkers.get(String(service.id));
      if (!booked || !service.resourceIds) return service;
      const resourceIds = service.resourceIds;
      const missing = [...booked].filter(
        (workerId) =>
          !resourceIds.some((id) => String(id) === String(workerId)),
      );
      return missing.length
        ? { ...service, resourceIds: [...resourceIds, ...missing] }
        : service;
    });
    const inCatalog = new Set(services.map((service) => String(service.id)));
    const retired = archivedServices.flatMap((service) => {
      const booked = bookedWorkers.get(String(service.id));
      return booked && !inCatalog.has(String(service.id))
        ? [{ ...service, resourceIds: [...booked] }]
        : [];
    });
    return retired.length ? [...catalog, ...retired] : catalog;
  }, [archivedServices, events, services]);

  const refreshVisibleRange = useCallback(() => {
    // These request lanes are deliberately independent. Appointment realtime
    // reconciliation must not abort the less frequent availability request.
    void refreshAppointments();
    void refreshAvailability();
  }, [refreshAppointments, refreshAvailability]);

  const handleRealtimeChange = useCallback(
    (change: AppointmentRealtimeChange<AppointmentRecord>) => {
      invalidateAppointmentFetch();
      if (
        (change.action === "created" || change.action === "updated") &&
        change.appointment
      ) {
        mergeServerAppointment(change.appointment);
      } else if (change.action === "deleted") {
        removeServerAppointments(
          change.deletedAppointmentIds ??
            (change.appointmentId ? [change.appointmentId] : []),
        );
      } else {
        void refreshAppointments();
        return;
      }
      setLastSyncedAt(new Date());
    },
    [
      invalidateAppointmentFetch,
      mergeServerAppointment,
      refreshAppointments,
      removeServerAppointments,
    ],
  );

  const { status: realtimeStatus, clientId: realtimeClientId } =
    useAppointmentRealtime<AppointmentRecord>({
      topics: realtimeTopics,
      onInvalidate: refreshAppointments,
      onChange: handleRealtimeChange,
    });

  const resolveAppointmentRecord = async (
    event: SchedulerEvent<AppointmentRecord>,
  ): Promise<AppointmentRecord> => {
    const appointment = event.data;
    if (!appointment) {
      throw new Error("Terminu nedostaju podaci potrebni za spremanje.");
    }
    const creation = pendingCreationsRef.current.get(String(appointment.id));
    return creation ? await creation : appointment;
  };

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
    const clientAssignmentProvided = Object.prototype.hasOwnProperty.call(
      values,
      "clientId",
    );
    const clientId =
      typeof values.clientId === "string" ? values.clientId : null;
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
      ...(clientAssignmentProvided ? { clientId } : {}),
    };
  };

  const nextEventMutationSequence = (eventId: string) => {
    const sequence = (eventMutationSequenceRef.current.get(eventId) ?? 0) + 1;
    eventMutationSequenceRef.current.set(eventId, sequence);
    return sequence;
  };

  function queueEventMutation(
    eventId: string,
    optimisticEvent: SchedulerEvent<AppointmentRecord>,
    execute: (clientMutationId: string) => Promise<AppointmentRecord>,
  ) {
    const sequence = nextEventMutationSequence(eventId);
    const clientMutationId = createMutationId();
    setPendingEvent(eventId, { sequence, event: optimisticEvent });

    return eventMutationQueueRef.current.enqueue(eventId, async () => {
      try {
        const appointment = await execute(clientMutationId);
        invalidateAppointmentFetch();
        mergeServerAppointment(appointment);
        setPendingEvent(eventId, null, sequence);
        setLastSyncedAt(new Date());
        return appointment;
      } catch (error) {
        setPendingEvent(eventId, null, sequence);
        throw error;
      }
    });
  }

  /**
   * Whether the worker would genuinely be in two places at once. A visit that
   * lands inside another service's međutermin shares its range without ever
   * needing an overlap override.
   */
  const hasAppointmentCollision = (
    eventId: SchedulerId | null,
    workerId: SchedulerId,
    occupancy: Array<{ start: Date; end: Date }>,
    status: string,
  ) =>
    BLOCKING_STATUSES.has(status) &&
    events.some((event) => {
      if (eventId != null && String(event.id) === String(eventId)) return false;
      if (!BLOCKING_STATUSES.has(event.data?.status ?? "PENDING")) return false;
      const candidateWorkerId =
        event.resourceValues?.resourceId ?? event.resourceId;
      if (String(candidateWorkerId) !== String(workerId)) return false;
      const busy = event.data
        ? occupancyOf(event.data)
        : [{ start: new Date(event.start), end: new Date(event.end) }];
      return busy.some((busyInterval) =>
        occupancy.some(
          (candidate) =>
            busyInterval.start < candidate.end &&
            busyInterval.end > candidate.start,
        ),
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
      showSchedulerNotification("Prvo odaberite uslugu.", "warning");
      return;
    }
    if (
      service.resourceIds &&
      !service.resourceIds.some(
        (resourceId) => String(resourceId) === String(selection.resourceId),
      )
    ) {
      showSchedulerNotification(
        "Odabrani djelatnik ne pruža ovu uslugu.",
        "warning",
      );
      return;
    }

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
        [{ start, end }],
        "PENDING",
      );
    const clientMutationId = createMutationId();
    const temporaryId = `pending:${clientMutationId}`;
    const optimisticAppointment: AppointmentRecord = {
      id: temporaryId,
      name: "Novi termin",
      startTime: start,
      endTime: end,
      description: "",
      phone: "",
      email: "",
      status: "PENDING",
      serviceId: Number(service.id),
      workerId: Number(selection.resourceId),
      locationId,
      updatedAt: new Date(),
    };
    setPendingEvent(temporaryId, {
      sequence: 1,
      event: appointmentToEvent(optimisticAppointment),
    });
    setSelectedSlot(null);

    const creation = apiRequest<AppointmentRecord>("/api/appointments/create", {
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
        clientMutationId,
        sourceClientId: realtimeClientId,
      }),
    });
    pendingCreationsRef.current.set(temporaryId, creation);

    try {
      const appointment = await creation;
      invalidateAppointmentFetch();
      mergeServerAppointment(appointment);
      setPendingEvent(temporaryId, null, 1);
      setLastSyncedAt(new Date());
    } catch (error) {
      pendingCreationsRef.current.delete(temporaryId);
      setPendingEvent(temporaryId, null, 1);
      showSchedulerNotification(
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
    const targetWorkerId =
      change.resourceValues?.resourceId ?? change.resourceId;
    const targetServiceId =
      change.resourceValues?.serviceId ??
      change.event.resourceValues?.serviceId;
    // The free window travels with the appointment until the server answers
    // with the authoritative snapshot.
    const movedIntervals = movedOccupancy(change, timeZone);
    const movedWindow =
      movedIntervals.length === 2
        ? { startsAt: movedIntervals[0]!.end, endsAt: movedIntervals[1]!.start }
        : null;

    try {
      const appointment = await resolveAppointmentRecord(change.event);
      const eventId = String(appointment.id);
      optimisticEvent.id = appointment.id;
      optimisticEvent.data = {
        ...appointment,
        startTime: start,
        endTime: end,
        unattendedStartsAt: movedWindow?.startsAt ?? null,
        unattendedEndsAt: movedWindow?.endsAt ?? null,
        workerId: Number(targetWorkerId),
        serviceId: Number(targetServiceId),
      };
      const overlapRequested =
        allowEventOverlap &&
        hasAppointmentCollision(
          appointment.id,
          targetWorkerId,
          movedIntervals,
          appointment.status,
        );
      await queueEventMutation(eventId, optimisticEvent, (clientMutationId) =>
        apiRequest<AppointmentRecord>("/api/appointments/modify", {
          method: "PATCH",
          body: JSON.stringify({
            ...mutationPayload(optimisticEvent, {
              resourceId: change.resourceId,
              resourceValues: change.resourceValues,
              start,
              end,
              allowOverlap: overlapRequested,
            }),
            clientMutationId,
            sourceClientId: realtimeClientId,
          }),
        }),
      );
    } catch (error) {
      showSchedulerNotification(
        error instanceof Error
          ? error.message
          : "Promjenu termina nije moguće spremiti.",
      );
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
    const appointment = await resolveAppointmentRecord(request.event);
    const targetWorkerId =
      request.resourceValues.resourceId ??
      request.resourceId ??
      request.event.resourceId;
    const previousStatus = appointment.status;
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
        appointment.id,
        targetWorkerId,
        shiftedOccupancy(appointment, start, end),
        targetStatus,
      );
    const workerId = Number(targetWorkerId);
    const serviceId = Number(request.resourceValues.serviceId);
    const clientAssignmentProvided = Object.prototype.hasOwnProperty.call(
      request.values,
      "clientId",
    );
    const nextClientId =
      typeof request.values.clientId === "string"
        ? request.values.clientId
        : null;
    const optimisticAppointment: AppointmentRecord = {
      ...appointment,
      name: request.title,
      startTime: start,
      endTime: end,
      workerId,
      serviceId,
      phone: String(request.values.phone ?? appointment.phone ?? ""),
      email: String(request.values.email ?? appointment.email ?? ""),
      description: String(
        request.values.description ?? appointment.description ?? "",
      ),
      status: targetStatus,
      clientId: clientAssignmentProvided ? nextClientId : appointment.clientId,
    };
    const optimisticEvent = appointmentToEvent(optimisticAppointment);
    try {
      await queueEventMutation(
        String(appointment.id),
        optimisticEvent,
        (clientMutationId) =>
          apiRequest<AppointmentRecord>("/api/appointments/modify", {
            method: "PATCH",
            body: JSON.stringify({
              ...mutationPayload(optimisticEvent, {
                title: request.title,
                resourceId: request.resourceId,
                resourceValues: request.resourceValues,
                start,
                end,
                values: request.values,
                allowOverlap: overlapRequested,
              }),
              clientMutationId,
              sourceClientId: realtimeClientId,
            }),
          }),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Promjenu termina nije moguće spremiti.";
      showSchedulerNotification(message);
      throw new Error(message);
    }
  };

  /** Opens the shared cancel dialog; the delete itself runs on confirmation. */
  const requestAppointmentCancellation = async (
    event: SchedulerEvent<AppointmentRecord>,
  ) => {
    if (!canManageAppointments) return;
    const appointment = await resolveAppointmentRecord(event);
    confirmCancel({
      appointmentId: String(appointment.id),
      summary: event.title,
      onConfirm: () => deleteAppointment(event),
    });
  };

  const deleteAppointment = async (
    event: SchedulerEvent<AppointmentRecord>,
  ) => {
    if (!canManageAppointments) return;
    const eventId = String((await resolveAppointmentRecord(event)).id);
    const sequence = nextEventMutationSequence(eventId);
    const clientMutationId = createMutationId();
    setPendingEvent(eventId, { sequence, event: null });
    try {
      const response = await eventMutationQueueRef.current.enqueue(
        eventId,
        () =>
          apiRequest<{
            cancelledAppointmentIds?: string[];
          }>("/api/appointments/delete", {
            method: "DELETE",
            body: JSON.stringify({
              id: eventId,
              clientMutationId,
              sourceClientId: realtimeClientId,
            }),
          }),
      );
      const deletedIds = response.cancelledAppointmentIds ?? [eventId];
      invalidateAppointmentFetch();
      removeServerAppointments(deletedIds);
      for (const deletedId of deletedIds) {
        setPendingEvent(String(deletedId), null);
      }
      setSelectedEventId(null);
      setLastSyncedAt(new Date());
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Termin nije moguće obrisati.";
      showSchedulerNotification(message);
      setPendingEvent(eventId, null, sequence);
      throw new Error(message);
    }
  };

  const handleVisibleRangeChange = (range: SchedulerVisibleRange) => {
    visibleRangeRef.current = { from: range.startDate, to: range.endDate };
    const rangeKey = `${range.startDate}|${range.endDate}`;

    // The server supplied the initial day already. Also avoid duplicate reads
    // when a view changes without changing its date range.
    if (lastVisibleRangeKeyRef.current === rangeKey) return;
    lastVisibleRangeKeyRef.current = rangeKey;
    void refreshVisibleRange();
  };

  const realtimePresentation = {
    connected: {
      label: "Uživo",
      dot: "bg-emerald-500",
    },
    connecting: {
      label: "Povezivanje…",
      dot: "bg-amber-500",
    },
    reconnecting: {
      label: "Ponovno povezivanje…",
      dot: "bg-amber-500",
    },
    error: {
      label: "Veza nije dostupna",
      dot: "bg-destructive",
    },
    disabled: {
      label: "Veza nije konfigurirana",
      dot: "bg-muted-foreground",
    },
  }[realtimeStatus];

  const initialScrollTime = useMemo(() => {
    const now = getZonedDateParts(new Date(), timeZone);
    return formatWallClockMinute(
      now.hour * 60 + now.minute - SCROLL_LEAD_MINUTES,
    );
  }, [timeZone]);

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
        settings={{
          resourceGrouping: {
            enabled: true,
            labels: {
              title: "Grupiranje",
              description:
                "Odaberite po kojim se resursima raspored vizualno razdvaja.",
              grouped: "Prikazano",
              ungrouped: "Skriveno",
              atLeastOneResource:
                "Najmanje jedna razina resursa mora ostati prikazana.",
              chooseResourcesTitle: "Odaberite podatke termina",
              chooseResourcesDescription:
                "Odaberite uslugu potrebnu za stvaranje termina.",
              createEvent: "Stvori termin",
              cancel: "Odustani",
            },
          },
          resourceSeparators: {
            enabled: true,
            labels: {
              title: "Razdjelnici resursa",
              description:
                "Dodajte jasnu granicu pri promjeni odabrane grupe resursa.",
              showSeparators: "Prikaži razdjelnike",
              separatorResource: "Razdvoji prema",
              separatorThickness: "Debljina",
              separatorColor: "Boja",
              on: "Uključeno",
              off: "Isključeno",
            },
          },
          persistenceKey: "booking-app:scheduler-preview:settings",
          labels: {
            title: "Postavke rasporeda",
            description: "Prilagodite način prikaza rasporeda na ovom uređaju.",
            settingsButton: "Postavke rasporeda",
            close: "Zatvori",
          },
        }}
        notifications={{
          notification: schedulerNotification,
          maxVisible: 4,
          closeLabel: "Zatvori obavijest",
          onDismiss: handleSchedulerNotificationDismiss,
        }}
        todayLabel="Danas"
        previousLabel="Prethodno razdoblje"
        nextLabel="Sljedeće razdoblje"
        fullscreenLabel="Prikaži preko cijelog zaslona"
        exitFullscreenLabel="Izađi iz prikaza preko cijelog zaslona"
        startTime="00:00"
        endTime="23:59"
        slotDuration={slotDuration}
        hourHeight={150}
        resourceMinWidth={100}
        minContentWidth={375}
        height="min(88vh, 1020px)"
        initialScrollTime={initialScrollTime}
        locale="hr-HR"
        timeZone={timeZone}
        hour12={false}
        eventLayout="stack"
        allowSelection={canManageAppointments}
        allowEventCreation={canManageAppointments}
        allowEventDrag={canManageAppointments}
        allowEventResize={canManageAppointments}
        allowEventOverlap
        eventContextMenu={
          canManageAppointments ? { longPressDelay: 500 } : false
        }
        eventEditor={
          canManageAppointments
            ? {
                resourceFieldMode: "separate",
                mode: "sidebar",
                labels: {
                  title: "Uredi termin",
                  edit: "Uredi",
                  name: "Ime",
                  resource: "Djelatnik i usluga",
                  start: "Početak",
                  end: "Završetak",
                  save: "Spremi",
                  delete: "Otkaži termin",
                  deleteConfirm: "Želite li otkazati ovaj termin?",
                  confirmDelete: "Nastavi…",
                  keepEvent: "Zadrži termin",
                  cancel: "Odustani",
                  close: "Zatvori uređivanje",
                  invalidRange: "Završetak mora biti nakon početka.",
                  required: "Ispunite sva obavezna polja.",
                },
                fields: [
                  {
                    name: "notifyClient",
                    label: "Obavijest klijentu",
                    render: ({ event }) => (
                      <button
                        type="button"
                        className="rrs-notify-client-action"
                        onClick={() =>
                          void resolveAppointmentRecord(event).then(
                            (appointment) =>
                              notifyChange({
                                appointmentId: String(appointment.id),
                              }),
                          )
                        }
                      >
                        Obavijesti klijenta o promjeni…
                      </button>
                    ),
                  },
                  ...(canViewClients
                    ? [
                        {
                          name: "clientId",
                          label: "Klijent",
                          getValue: (
                            event: SchedulerEvent<AppointmentRecord>,
                          ) => event.data?.clientId ?? null,
                          render: ({
                            value,
                            setValue,
                            setFieldValue,
                            updateDraft,
                          }: SchedulerEventEditorFieldRenderArgs<AppointmentRecord>) => (
                            <SchedulerClientCard
                              clientId={
                                typeof value === "string" ? value : null
                              }
                              timeZone={timeZone}
                              onClientChange={(
                                client: SchedulerClientSelection | null,
                              ) => {
                                setValue(client?.id ?? null);
                                if (!client) return;
                                updateDraft({ title: client.name });
                                setFieldValue("phone", client.phone ?? "");
                                setFieldValue("email", client.email ?? "");
                              }}
                            />
                          ),
                        },
                      ]
                    : [
                        {
                          name: "phone",
                          label: "Telefon",
                          type: "tel" as const,
                        },
                        {
                          name: "email",
                          label: "E-mail",
                          type: "email" as const,
                        },
                        {
                          name: "description",
                          label: "Napomena",
                          type: "textarea" as const,
                          placeholder: "Dodatna napomena o terminu…",
                        },
                      ]),
                  {
                    name: "status",
                    label: "Status",
                    type: "select",
                    // Only the decisions a person can actually make. "U tijeku"
                    // and "Završeno" are the clock's to give, so offering them
                    // here would just be a way to lie about the day.
                    options: SELECTABLE_APPOINTMENT_STATUSES.map((value) => ({
                      value,
                      label: APPOINTMENT_STATUS_LABELS[value] ?? value,
                    })),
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
        onEventDelete={requestAppointmentCancellation}
        onAvailabilityViolation={({ blockingSegments }) =>
          showSchedulerNotification(
            blockingSegments[0]?.source?.reason ??
              blockingSegments[0]?.source?.label ??
              "Odabrano vrijeme nije dostupno.",
            "warning",
          )
        }
        validateEventChange={(change, { events: currentEvents }) => {
          const service = serviceResources.find(
            (candidate) =>
              String(candidate.id) ===
              String(
                change.resourceValues?.serviceId ??
                  change.event.resourceValues?.serviceId ??
                  "",
              ),
          );
          if (
            service?.resourceIds &&
            !service.resourceIds.some(
              (resourceId) => String(resourceId) === String(change.resourceId),
            )
          ) {
            return {
              valid: false,
              reason: "Odabrani djelatnik ne pruža ovu uslugu.",
            };
          }
          if (allowEventOverlap) return true;

          const moved = movedOccupancy(change, timeZone);
          const busy = (currentEvents ?? []).some((candidate) => {
            if (String(candidate.id) === String(change.event.id)) return false;
            const record = candidate.data;
            if (!record || !BLOCKING_STATUSES.has(record.status)) return false;
            if (
              String(
                candidate.resourceValues?.resourceId ?? candidate.resourceId,
              ) !== String(change.resourceId)
            ) {
              return false;
            }
            return occupancyOf(record).some((busyInterval) =>
              moved.some(
                (movedInterval) =>
                  busyInterval.start < movedInterval.end &&
                  busyInterval.end > movedInterval.start,
              ),
            );
          });
          return busy
            ? {
                valid: false,
                reason:
                  "Djelatnik u to vrijeme radi s drugim klijentom. Međutermin mora stati u slobodni dio termina.",
              }
            : true;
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
        renderEvent={({
          event,
          resourcePath,
          isSelected,
          isDragging,
          drag,
        }) => {
          const assignedService = resourcePath.find(
            (entry) => entry.field === "serviceId",
          )?.resource;
          return (
            <div className="grid min-w-0 gap-1">
              <span className="text-[11px] font-semibold opacity-80">
                {isDragging && drag ? (
                  <span className="text-sm font-bold">
                    {drag.change.startTime}
                  </span>
                ) : (
                  formatTime(event.start, {
                    locale: "hr-HR",
                    timeZone,
                    hour12: false,
                  })
                )}
                {isSelected ? " · odabrano" : ""}
              </span>
              <strong className="truncate text-[13px]">{event.title}</strong>
              {assignedService ? (
                <span className="truncate text-[10px] font-medium opacity-70">
                  {assignedService.name}
                </span>
              ) : null}
              {event.data?.unattendedStartsAt && event.data.unattendedEndsAt ? (
                <span className="truncate text-[10px] font-medium opacity-70">
                  Međutermin{" "}
                  {formatTime(new Date(event.data.unattendedStartsAt), {
                    locale: "hr-HR",
                    timeZone,
                    hour12: false,
                  })}
                  –
                  {formatTime(new Date(event.data.unattendedEndsAt), {
                    locale: "hr-HR",
                    timeZone,
                    hour12: false,
                  })}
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
            dataSource={serviceResources}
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
