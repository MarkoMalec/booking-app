"use client";

import {
  useEffect,
  useState,
  useCallback,
  memo,
  useMemo,
  useRef,
  type CSSProperties,
} from "react";
import EJ2_LOCALE from "./hrvatski.json";
import { setCulture, createElement } from "@syncfusion/ej2-base";
import {
  ScheduleComponent,
  ResourcesDirective,
  ResourceDirective,
  ViewsDirective,
  ViewDirective,
  Inject,
  TimelineViews,
  Resize,
  DragAndDrop,
  TimelineMonth,
  ActionEventArgs,
  Day,
  Week,
  Month,
  ResourceDetails,
  EventRenderedArgs,
} from "@syncfusion/ej2-react-schedule";
import { L10n, loadCldr } from "@syncfusion/ej2-base";
import frNumberData from "@syncfusion/ej2-cldr-data/main/hr/numbers.json";
import frtimeZoneData from "@syncfusion/ej2-cldr-data/main/hr/timeZoneNames.json";
import frGregorian from "@syncfusion/ej2-cldr-data/main/hr/ca-gregorian.json";
import frNumberingSystem from "@syncfusion/ej2-cldr-data/supplemental/numberingSystems.json";
import { Avatar, AvatarImage } from "./ui/avatar";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import toast from "react-hot-toast";
import {
  type DbAppointment,
  type SchedulerEvent,
  mergeDbIntoEvent,
} from "~/lib/scheduler/adapters";

loadCldr(frNumberData, frtimeZoneData, frGregorian, frNumberingSystem);

L10n.load({ hr: EJ2_LOCALE.hr });
setCulture("hr");

const SCHEDULER_HOUR_HEIGHT_PX = 80;

interface SchedulerProps {
  appointments: SchedulerEvent[];
  initialRange: { from: string; to: string };
  services: Array<{
    id: number;
    name: string;
    workers: Array<{ id: number }>;
  }>;
  workers: Array<{
    id: number;
    name: string | null;
    image: string | null;
    color: string | null;
  }>;
  slotIntervalMinutes: number;
  timezone: string;
  locationId: string | null;
  canManageAppointments: boolean;
}

function cloneSchedulerEvent(event: SchedulerEvent): SchedulerEvent {
  return {
    ...event,
    startTime: new Date(event.startTime),
    endTime: new Date(event.endTime),
    dateCreated: new Date(event.dateCreated),
  };
}

const Scheduler = ({
  appointments,
  initialRange,
  services,
  workers,
  slotIntervalMinutes,
  timezone,
  locationId,
  canManageAppointments,
}: SchedulerProps) => {
  const scheduleRef = useRef<ScheduleComponent | null>(null);
  const [realTimeAppointments, setRealTimeAppointments] = useState<
    SchedulerEvent[]
  >(() => appointments);
  const dragRollbackRef = useRef(new Map<string, SchedulerEvent>());
  const dragSaveVersionRef = useRef(new Map<string, number>());
  const refreshVersionRef = useRef(0);
  const [loadedRange, setLoadedRange] = useState(initialRange);

  const { doFetch } = useMutatingFetch();

  // Remap initial prop changes
  useEffect(() => {
    setRealTimeAppointments(appointments);
  }, [appointments]);

  const eventSettings = useMemo(
    () => ({
      dataSource: realTimeAppointments,
      allowAdding: canManageAppointments,
      allowEditing: canManageAppointments,
      allowDeleting: canManageAppointments,
      fields: {
        id: "id",
        subject: {
          title: "Klijent",
          name: "name",
          validation: { required: true },
        },
        startTime: { title: "Od", name: "startTime" },
        endTime: { title: "Do", name: "endTime" },
        description: { title: "Bilješke / Detalji", name: "description" },
        phone: { title: "Telefon", name: "phone" },
      },
    }),
    [canManageAppointments, realTimeAppointments],
  );

  const refreshAppointments = useCallback(
    async (range: { from: string; to: string }) => {
      if (dragSaveVersionRef.current.size > 0) return;
      const version = ++refreshVersionRef.current;
      try {
        const query = new URLSearchParams(range);
        const response = await fetch(`/api/admin/appointments?${query}`, {
          cache: "no-store",
        });
        if (!response.ok || refreshVersionRef.current !== version) return;
        const body = (await response.json()) as {
          appointments: Array<
            Omit<SchedulerEvent, "startTime" | "endTime" | "dateCreated"> & {
              startTime: string;
              endTime: string;
              dateCreated: string;
            }
          >;
        };
        setRealTimeAppointments(
          body.appointments.map((appointment) => ({
            ...appointment,
            startTime: new Date(appointment.startTime),
            endTime: new Date(appointment.endTime),
            dateCreated: new Date(appointment.dateCreated),
          })),
        );
      } catch {
        // Keep the currently rendered calendar when a background refresh fails.
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    const interval = window.setInterval(() => {
      if (!cancelled) void refreshAppointments(loadedRange);
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [loadedRange, refreshAppointments]);

  const scheduleDate = useCallback(
    (date: Date) => {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(date);
      const value = Object.fromEntries(
        parts.map((part) => [part.type, part.value]),
      );
      return `${value.year}-${value.month}-${value.day}`;
    },
    [timezone],
  );

  const refreshVisibleRange = useCallback(() => {
    const dates = scheduleRef.current?.getCurrentViewDates() ?? [];
    const first = dates[0];
    const last = dates[dates.length - 1];
    if (!first || !last) return;
    const range = { from: scheduleDate(first), to: scheduleDate(last) };
    setLoadedRange(range);
    void refreshAppointments(range);
  }, [refreshAppointments, scheduleDate]);

  const onActionComplete = useCallback(
    (args: ActionEventArgs) => {
      if (
        args.requestType === "dateNavigate" ||
        args.requestType === "viewNavigate"
      ) {
        window.requestAnimationFrame(refreshVisibleRange);
        return;
      }
      if (!canManageAppointments) return;
      if (args.requestType === "eventChanged") {
        const records = Array.isArray(args.data) ? args.data : [args.data];
        const updatedAppointment = records[0];

        if (!updatedAppointment?.id) return;

        const appointmentId = String(updatedAppointment.id);
        const previous = dragRollbackRef.current.get(appointmentId);
        dragRollbackRef.current.delete(appointmentId);
        const saveVersion =
          (dragSaveVersionRef.current.get(appointmentId) ?? 0) + 1;
        dragSaveVersionRef.current.set(appointmentId, saveVersion);

        void doFetch<DbAppointment>(
          "/api/appointments/modify",
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: appointmentId,
              locationId:
                updatedAppointment.locationId ??
                previous?.locationId ??
                locationId,
              workerId: updatedAppointment.consultantID,
              serviceId: updatedAppointment.departmentID,
              name: updatedAppointment.name || "",
              startTime: updatedAppointment.startTime,
              phone: updatedAppointment.phone || "",
              description: updatedAppointment.description || "",
            }),
          },
          {},
        ).then((data) => {
          if (dragSaveVersionRef.current.get(appointmentId) !== saveVersion) {
            return;
          }
          dragSaveVersionRef.current.delete(appointmentId);

          if (data === undefined && previous) {
            setRealTimeAppointments((current) =>
              current.map((event) =>
                event.id === appointmentId
                  ? cloneSchedulerEvent(previous)
                  : event,
              ),
            );
            return;
          }

          if (data) {
            setRealTimeAppointments((current) =>
              current.map((event) =>
                event.id === data.id ? mergeDbIntoEvent(event, data) : event,
              ),
            );
            toast.success("Termin je uspješno izmijenjen.");
          }
        });
        return;
      }

      if (args.requestType !== "eventRemoved") return;

      if (Array.isArray(args.data) && args.data.length > 0) {
        const deletedAppointment = args.data[0];

        void doFetch(
          "/api/appointments/delete",
          {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              id: deletedAppointment.id,
            }),
          },
          {
            onSuccessCallback(data: { cancelledAppointmentIds?: string[] }) {
              const cancelledIds = new Set(
                data.cancelledAppointmentIds ?? [String(deletedAppointment.id)],
              );
              setRealTimeAppointments((current) =>
                current.filter((event) => !cancelledIds.has(event.id)),
              );
              toast.success(
                cancelledIds.size > 1
                  ? "Cijela povezana rezervacija je otkazana."
                  : "Termin je otkazan.",
              );
            },
          },
        );
      }
    },
    [canManageAppointments, doFetch, locationId, refreshVisibleRange],
  );

  // Intercept creation before Scheduler inserts a placeholder event
  const onActionBegin = useCallback(
    async (args: ActionEventArgs) => {
      if (!canManageAppointments) {
        if (
          args.requestType === "eventChange" ||
          args.requestType === "eventCreate" ||
          args.requestType === "eventRemove"
        ) {
          args.cancel = true;
        }
        return;
      }
      if (args.requestType === "eventChange") {
        const records = Array.isArray(args.data) ? args.data : [args.data];
        const updatedAppointment = records[0];

        if (!updatedAppointment?.id) {
          args.cancel = true;
          return;
        }

        if ((updatedAppointment.bookingSize ?? 1) > 1) {
          args.cancel = true;
          toast.error(
            "Višedijelnu rezervaciju nije moguće pomicati po jednoj usluzi. Otkažite i ponovno rezervirajte cijeli posjet.",
          );
          return;
        }

        const appointmentId = String(updatedAppointment.id);
        const previous = realTimeAppointments.find(
          (event) => event.id === appointmentId,
        );
        if (previous) {
          dragRollbackRef.current.set(
            appointmentId,
            cloneSchedulerEvent(previous),
          );
        }
        return;
      }

      if (args.requestType === "eventCreate") {
        const records = Array.isArray(args.data) ? args.data : [args.data];
        const draft = records[0];
        // Cancel default optimistic insertion
        args.cancel = true;

        try {
          await doFetch(
            "/api/appointments/create",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                serviceId: draft.departmentID,
                workerId: draft.consultantID,
                locationId,
                startTime: draft.startTime,
                name: draft.name || "",
                phone: draft.phone || "",
                description: draft.description || "",
              }),
            },
            {
              onSuccessCallback(data) {
                // Ovdje rucno dodajem event u state jer realtime event mozda ne stigne ili stigne ali kasnije
                setRealTimeAppointments((prev) => {
                  if (prev.some((p) => p.id === data.id)) return prev;
                  return [
                    ...prev,
                    {
                      id: data.id,
                      name: data.name,
                      startTime: new Date(data.startTime),
                      endTime: new Date(data.endTime),
                      consultantID: data.workerId,
                      departmentID: data.serviceId,
                      description: data.description ?? undefined,
                      phone: data.phone ?? undefined,
                      color: data.worker?.color,
                      dateCreated: new Date(data.dateCreated),
                      status: data.status,
                      userId: data.userId,
                      serviceId: data.serviceId,
                      workerId: data.workerId,
                      locationId: data.locationId ?? locationId ?? "",
                      price: data.price ?? undefined,
                    },
                  ];
                });
                toast.success(`Event ${data.name} uspjesno kreiran!`);
              },
              onErrorCallback() {
                toast.error("Neuspjelo kreiranje termina");
              },
            },
          );
        } catch (e) {
          console.error("Create appointment failed", e);
        }
      }
    },
    [canManageAppointments, doFetch, locationId, realTimeAppointments],
  );

  interface PopupOpenArgs {
    type: string;
    element: HTMLElement;
    data: Record<string, any>;
  }

  const onPopupOpen = useCallback((args: PopupOpenArgs) => {
    if (args.type === "Editor") {
      if (!args.element.querySelector(".custom-field-row")) {
        let row = createElement("div", {
          className:
            "custom-field-row phone e-float-input e-control-wrapper e-input-group",
        });

        let startEndRowElement = args.element.querySelector(
          ".e-start-end-row",
        ) as HTMLElement;

        if (startEndRowElement) {
          startEndRowElement.parentNode?.insertBefore(row, startEndRowElement);

          let phoneContainer = createElement("div", {
            className: "custom-field-container",
          });
          let phoneInputLabel = createElement("label", {
            className: "e-float-text e-label-top",
            attrs: { for: "phone" },
            innerHTML: "Telefon",
          });
          let phoneInputEle = createElement("input", {
            className: "e-field",
            attrs: {
              name: "phone",
              type: "text",
              value: args.data.phone || "",
            },
          });
          phoneContainer.appendChild(phoneInputEle);
          phoneContainer.appendChild(phoneInputLabel);
          row.appendChild(phoneContainer);
        }
      }
    }
  }, []);

  const workersData = useMemo(
    () =>
      workers.map((worker) => ({
        id: worker.id,
        name: worker.name,
        color: worker.color,
        image: worker.image || undefined,
      })),
    [workers],
  );

  // console.log(workersData, "Workers Data ===================");

  const servicesData = useMemo(
    () =>
      services.flatMap((service) =>
        service.workers.map((worker) => ({
          id: service.id,
          name: service.name,
          groupId: worker.id,
        })),
      ),
    [services],
  );

  // console.log(servicesData, "Services Data ===================");

  const getConsultantName = useCallback((value: ResourceDetails): string => {
    return (value as ResourceDetails).resourceData[
      (value as ResourceDetails).resource.textField as string
    ] as string;
  }, []);

  const getConsultantImage = useCallback((value: ResourceDetails): string => {
    return (value as ResourceDetails).resourceData.image as string;
  }, []);

  const getConsultantDesignation = useCallback(
    (value: ResourceDetails): string => {
      return (value as ResourceDetails).resourceData.Designation as string;
    },
    [],
  );

  const resourceHeaderTemplate = useCallback(
    (props: any) => {
      return (
        <div className="template-wrap">
          <div className="specialist-category flex items-center gap-2">
            <Avatar className="inline-block">
              <AvatarImage
                src={getConsultantImage(props)}
                alt={getConsultantName(props)}
              />
            </Avatar>
            <div className="specialist-name"> {getConsultantName(props)}</div>
            <div className="specialist-designation">
              {getConsultantDesignation(props)}
            </div>
          </div>
        </div>
      );
    },
    [getConsultantImage, getConsultantName, getConsultantDesignation],
  );

  const groupSettings = useCallback(
    () => ({
      enableCompactView: true,
      resources: ["Djelatnici", "Usluge"],
    }),
    [],
  );

  const timeScaleSettings = useMemo(() => {
    const usesHourlyHeader =
      slotIntervalMinutes <= 60 && 60 % slotIntervalMinutes === 0;

    return {
      enable: true,
      interval: usesHourlyHeader ? 60 : slotIntervalMinutes,
      slotCount: usesHourlyHeader ? 60 / slotIntervalMinutes : 1,
      majorSlotTemplate: null,
      minorSlotTemplate: null,
    };
  }, [slotIntervalMinutes]);

  // Syncfusion drag calculations use integer offsetHeight values. Keeping each
  // slot on a whole pixel prevents the dragged event from drifting from its row.
  const schedulerStyle = useMemo(
    () =>
      ({
        "--scheduler-slot-height": `${Math.max(
          1,
          Math.round(
            (SCHEDULER_HOUR_HEIGHT_PX *
              (timeScaleSettings.interval / timeScaleSettings.slotCount)) /
              60,
          ),
        )}px`,
      }) as CSSProperties,
    [timeScaleSettings],
  );

  const positionInitialScroll = useCallback(() => {
    const schedule = scheduleRef.current;
    if (!schedule) return;

    schedule.scrollTo("09:00");

    window.requestAnimationFrame(() => {
      const content = schedule.element.querySelector<HTMLElement>(
        ".e-vertical-view .e-content-wrap",
      );
      if (!content) return;

      content.scrollTop = Math.max(
        0,
        content.scrollTop - content.clientHeight / 2,
      );
    });
  }, []);

  const cellTemplate = useCallback((props: any) => {
    return (
      <div className="cell-template">
        {/* <div className="cell-date">{props.date.getDate()}</div>
        <div className="cell-day">{props.date.toDateString().split(" ")[0]}</div> */}
        {/* <div className="border-2 h-10"></div> */}
      </div>
    );
  }, []);

  const workerColorMap = useMemo(() => {
    const map = new Map<number, string | undefined>();
    for (const w of workersData) map.set(w.id, w.color ?? undefined);
    return map;
  }, [workersData]);

  const getContrastColor = (hex?: string) => {
    if (!hex) return "#111827";

    const c = hex.replace("#", "");
    if (![3, 6].includes(c.length)) return "#111827";

    const fullHex =
      c.length === 3
        ? c
            .split("")
            .map((ch) => ch + ch)
            .join("")
        : c;

    const r = parseInt(fullHex.slice(0, 2), 16) / 255;
    const g = parseInt(fullHex.slice(2, 4), 16) / 255;
    const b = parseInt(fullHex.slice(4, 6), 16) / 255;

    const srgb = [r, g, b].map((v) =>
      v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
    );

    const luminance = 0.2126 * srgb[0]! + 0.7152 * srgb[1]! + 0.0722 * srgb[2]!;

    const contrastWithWhite = 1.05 / (luminance + 0.05);
    const contrastWithBlack = (luminance + 0.05) / 0.16;

    return contrastWithWhite >= contrastWithBlack ? "#FFFFFF" : "#000000";
  };

  const onEventRendered = useCallback(
    (args: EventRenderedArgs) => {
      const data: any = args.data;
      const workerId = data.consultantID;
      const color = workerColorMap.get(workerId);
      if (color && args.element) {
        (args.element as HTMLElement).style.backgroundColor = color;
        (args.element as HTMLElement).style.borderColor = color;
        (args.element as HTMLElement).style.color = getContrastColor(color);
      }
      if (args.element && (data.bookingSize ?? 1) > 1) {
        const sequence = Number(data.bookingSequence ?? 0) + 1;
        (args.element as HTMLElement).title =
          `Povezana rezervacija · usluga ${sequence}/${data.bookingSize}`;
        (args.element as HTMLElement).dataset.bookingGroup = data.bookingId;
        const subject = (args.element as HTMLElement).querySelector(
          ".e-subject",
        );
        if (subject && !subject.querySelector("[data-booking-sequence]")) {
          const marker = document.createElement("span");
          marker.dataset.bookingSequence = "true";
          marker.textContent = ` · ${sequence}/${data.bookingSize}`;
          marker.style.fontWeight = "600";
          subject.appendChild(marker);
        }
      }
    },
    [workerColorMap],
  );

  return (
    <div className="schedule-container mt-10" style={schedulerStyle}>
      <ScheduleComponent
        id="scheduler"
        ref={scheduleRef}
        className="rounded-2xl shadow-lg"
        cssClass="schedule-cell-dimension"
        width="100%"
        height="100%"
        currentView="Week"
        created={positionInitialScroll}
        workHours={{ start: "08:00" }}
        popupOpen={onPopupOpen}
        firstDayOfWeek={1}
        eventSettings={eventSettings}
        group={groupSettings()}
        resourceHeaderTemplate={resourceHeaderTemplate}
        actionComplete={onActionComplete}
        actionBegin={onActionBegin}
        timeScale={timeScaleSettings}
        rowAutoHeight={true}
        enablePersistence={true}
        cellTemplate={cellTemplate}
        timezone={timezone}
        eventRendered={onEventRendered}
        allowOverlap={false}
        readonly={!canManageAppointments}
        allowDragAndDrop={canManageAppointments}
        allowResizing={canManageAppointments}
      >
        <ResourcesDirective>
          {/* Workers (Consultants) */}
          <ResourceDirective
            field="consultantID"
            title="Djelatnik"
            name="Djelatnici"
            allowMultiple={true}
            dataSource={workersData}
            textField="name"
            idField="id"
            colorField="color"
          />
          {/* Services (Departments) */}
          <ResourceDirective
            field="departmentID"
            title="Usluga"
            name="Usluge"
            allowMultiple={true}
            dataSource={servicesData}
            textField="name"
            idField="id"
            groupIDField="groupId"
            colorField="color"
          />
        </ResourcesDirective>
        <ViewsDirective>
          <ViewDirective option="Day" />
          <ViewDirective option="Week" />
          <ViewDirective option="TimelineDay" />
          <ViewDirective option="TimelineWeek" />
        </ViewsDirective>
        <Inject
          services={[
            TimelineViews,
            TimelineMonth,
            Day,
            Week,
            Resize,
            DragAndDrop,
          ]}
        />
      </ScheduleComponent>
      {/* <pre>{JSON.stringify(realTimeAppointments.sort((a, b) => b.Id - a.Id), null, 2)}</pre> */}
    </div>
  );
};

export default memo(Scheduler);
