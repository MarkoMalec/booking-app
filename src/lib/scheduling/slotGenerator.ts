import { AppointmentStatus, type Prisma } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "../prisma.ts";
import {
  type Interval,
  intersectIntervals,
  isValidBusinessDate,
  subtractIntervals,
} from "./intervals.ts";
import {
  occupiedIntervals,
  resolveUnattendedWindow,
} from "./unattendedWindow.ts";
import {
  measureSlotQuality,
  shouldExposeOnlineSlot,
  type OnlineBookingSlotMode,
  type SlotQuality,
} from "./slotRanking.ts";
import { effectiveShiftRulesForDate } from "./shiftRecurrence.ts";

const BLOCKING_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_PROGRESS,
];
const MAX_SLOT_INTERVAL_MINUTES = 120;

type ClockInterval = { startsAt: string; endsAt: string };
type SchedulingDatabase = Pick<
  Prisma.TransactionClient,
  | "location"
  | "workerService"
  | "workerLocationAssignment"
  | "workerTransfer"
  | "workerShift"
  | "workerBreak"
  | "workerScheduleException"
  | "locationClosure"
  | "appointment"
  | "waitlistOffer"
>;

function withSchedulingRequestCache(
  database: SchedulingDatabase,
): SchedulingDatabase {
  const cache = new Map<string, Promise<unknown>>();
  const remember = <T>(key: string, load: () => Promise<T>): Promise<T> => {
    const existing = cache.get(key);
    if (existing) return existing as Promise<T>;
    const pending = load();
    cache.set(key, pending);
    return pending;
  };
  const key = (model: string, args: unknown) =>
    `${model}:${JSON.stringify(args)}`;

  return {
    location: database.location,
    workerService: {
      findMany: (args: Prisma.WorkerServiceFindManyArgs) =>
        remember(key("workerService", args), () =>
          database.workerService.findMany(args),
        ),
    },
    workerLocationAssignment: {
      findFirst: (args: Prisma.WorkerLocationAssignmentFindFirstArgs) =>
        remember(key("workerLocationAssignment", args), () =>
          database.workerLocationAssignment.findFirst(args),
        ),
    },
    workerTransfer: {
      findFirst: (args: Prisma.WorkerTransferFindFirstArgs) =>
        remember(key("workerTransfer", args), () =>
          database.workerTransfer.findFirst(args),
        ),
    },
    workerShift: {
      findMany: (args: Prisma.WorkerShiftFindManyArgs) =>
        remember(key("workerShift", args), () =>
          database.workerShift.findMany(args),
        ),
    },
    workerBreak: {
      findMany: (args: Prisma.WorkerBreakFindManyArgs) =>
        remember(key("workerBreak", args), () =>
          database.workerBreak.findMany(args),
        ),
    },
    workerScheduleException: {
      findMany: (args: Prisma.WorkerScheduleExceptionFindManyArgs) =>
        remember(key("workerScheduleException", args), () =>
          database.workerScheduleException.findMany(args),
        ),
    },
    locationClosure: {
      findMany: (args: Prisma.LocationClosureFindManyArgs) =>
        remember(key("locationClosure", args), () =>
          database.locationClosure.findMany(args),
        ),
    },
    appointment: {
      findMany: (args: Prisma.AppointmentFindManyArgs) =>
        remember(key("appointment", args), () =>
          database.appointment.findMany(args),
        ),
    },
    waitlistOffer: {
      findMany: (args: Prisma.WaitlistOfferFindManyArgs) =>
        remember(key("waitlistOffer", args), () =>
          database.waitlistOffer.findMany(args),
        ),
    },
  } as unknown as SchedulingDatabase;
}

export interface SlotOptions {
  businessId: string;
  locationId: string;
  workerId: number;
  serviceId: number;
  date: string;
  maxSlots?: number;
  excludeAppointmentId?: string;
  ignoreBookingWindow?: boolean;
  now?: Date;
  database?: SchedulingDatabase;
  /** Internal-only cadence override used to validate chained service starts. */
  stepMinutesOverride?: number;
  /** Internal-only duration used when an administrator resizes an event. */
  durationOverride?: number;
  /** Internal-only policy for an authorized manual scheduler override. */
  allowAppointmentOverlap?: boolean;
  /**
   * Let a visit that already sits on a retired service keep it while being
   * moved. Archiving means "nothing new books this", not "what is booked is
   * frozen" -- staff still have to be able to reschedule the visits that were
   * on the books when the service came off them. Never set on a path that
   * chooses a service: it only ever preserves one an appointment already has.
   */
  allowArchivedService?: boolean;
  /**
   * Hide windows a pending waiting-list offer is holding. Set only on the
   * public path: staff must keep seeing -- and be able to use -- the whole
   * schedule, and a hold is a promise made to a client, not a real booking.
   */
  respectWaitlistHolds?: boolean;
  /** The offer being claimed, whose own hold must not block its own slot. */
  excludeWaitlistOfferId?: string;
}

export interface GeneratedSlot {
  startTime: string;
  endTime: string;
  timeZone: string;
}

export interface PublicGeneratedSlot extends GeneratedSlot {
  workerId: number;
  recommended: boolean;
  totalPrice: number;
  totalServiceMinutes: number;
  totalWaitMinutes: number;
  segments: PublicGeneratedSegment[];
}

export interface PublicGeneratedSegment extends GeneratedSlot {
  serviceId: number;
  workerId: number;
  duration: number;
  price: number;
  /**
   * The service's "mjesto za međutermin" resolved against this exact start, or
   * null when the service has none. Write paths snapshot it onto the
   * appointment so the catalog can never rewrite it afterwards.
   */
  unattendedStartsAt: string | null;
  unattendedEndsAt: string | null;
}

export interface PublicSlotOptions extends Omit<
  SlotOptions,
  "workerId" | "serviceId"
> {
  workerId?: number;
  serviceIds: number[];
}

type SlotCandidate = GeneratedSlot & {
  workerId: number;
  duration: number;
  price: number;
  unattendedStartsAt: string | null;
  unattendedEndsAt: string | null;
  quality: SlotQuality;
};

export type SlotResolution = GeneratedSlot & {
  duration: number;
  price: number;
  unattendedStartsAt: string | null;
  unattendedEndsAt: string | null;
};

export class SchedulingError extends Error {
  constructor(
    public readonly code:
      | "INVALID_DATE"
      | "INVALID_TIME"
      | "INVALID_DURATION"
      | "NOT_QUALIFIED"
      | "NOT_AVAILABLE"
      | "NOT_CONFIGURED",
    message: string,
  ) {
    super(message);
    this.name = "SchedulingError";
  }
}

function weekdayForDate(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day)).getUTCDay();
}

function localDateTime(date: string, time: string, timezone: string): Date {
  const localValue = `${date}T${time}`;
  const instant = fromZonedTime(localValue, timezone);
  const roundTrip = formatInTimeZone(instant, timezone, "yyyy-MM-dd'T'HH:mm");

  if (roundTrip !== localValue) {
    throw new SchedulingError(
      "INVALID_TIME",
      `Local time ${localValue} does not exist in ${timezone}.`,
    );
  }

  return instant;
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function clockIntervalsToInstants(
  date: string,
  timezone: string,
  intervals: ClockInterval[],
): Interval[] {
  return intervals.map((interval) => ({
    start: localDateTime(date, interval.startsAt, timezone),
    end: localDateTime(date, interval.endsAt, timezone),
  }));
}

async function getSettings(
  businessId: string,
  locationId: string,
  database: SchedulingDatabase = prisma,
) {
  const location = await database.location.findFirst({
    where: { id: locationId, businessId, status: "ACTIVE" },
    include: { settings: true, openingHours: true },
  });

  if (!location?.settings) {
    throw new SchedulingError(
      "NOT_CONFIGURED",
      "Location scheduling settings have not been configured.",
    );
  }

  return {
    ...location.settings,
    onlineBookingSlotMode:
      location.settings.onlineBookingSlotMode ?? ("ALL" as const),
    timezone: location.timezone,
    openingHours: location.openingHours,
  };
}

function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.start < b.end && a.end > b.start;
}

function bookedMinutesInDay(
  appointments: { startTime: Date; endTime: Date }[],
  dayStart: Date,
  dayEnd: Date,
): number {
  return appointments.reduce((total, appointment) => {
    const start =
      appointment.startTime > dayStart ? appointment.startTime : dayStart;
    const end = appointment.endTime < dayEnd ? appointment.endTime : dayEnd;
    return (
      total +
      Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000))
    );
  }, 0);
}

async function generateSlotCandidates(
  opts: SlotOptions,
  resolvedSettings?: Awaited<ReturnType<typeof getSettings>>,
): Promise<SlotCandidate[]> {
  if (!isValidBusinessDate(opts.date)) {
    throw new SchedulingError(
      "INVALID_DATE",
      "Date must be a real YYYY-MM-DD date.",
    );
  }

  const database = opts.database ?? prisma;
  const settings =
    resolvedSettings ??
    (await getSettings(opts.businessId, opts.locationId, database));
  const weekday = weekdayForDate(opts.date);
  const dayStart = localDateTime(opts.date, "00:00", settings.timezone);
  const nextDate = formatInTimeZone(
    new Date(dayStart.getTime() + 36 * 60 * 60_000),
    settings.timezone,
    "yyyy-MM-dd",
  );
  const dayEnd = localDateTime(nextDate, "00:00", settings.timezone);
  const calendarDate = new Date(`${opts.date}T00:00:00.000Z`);

  const [
    workerServices,
    regularAssignment,
    temporaryTransfer,
    shifts,
    breaks,
    exceptions,
    closures,
    appointments,
    waitlistHolds,
  ] = await Promise.all([
    database.workerService.findMany({
      where: {
        workerId: opts.workerId,
        worker: { businessId: opts.businessId, status: "ACTIVE" },
        service: {
          businessId: opts.businessId,
          ...(opts.allowArchivedService ? {} : { archivedAt: null }),
        },
      },
      select: {
        serviceId: true,
        customDuration: true,
        customPrice: true,
        locationSettings: {
          where: {
            businessId: opts.businessId,
            locationId: opts.locationId,
          },
          select: { slotIntervalMinutes: true },
          take: 1,
        },
        service: {
          select: {
            duration: true,
            price: true,
            unattendedOffsetMinutes: true,
            unattendedDurationMinutes: true,
            locations: {
              where: {
                businessId: opts.businessId,
                locationId: opts.locationId,
              },
              select: {
                enabled: true,
                durationOverride: true,
                priceOverride: true,
                slotIntervalMinutes: true,
              },
            },
          },
        },
      },
      orderBy: { serviceId: "asc" },
    }),
    database.workerLocationAssignment.findFirst({
      where: {
        businessId: opts.businessId,
        workerId: opts.workerId,
        locationId: opts.locationId,
        startsAt: { lt: dayEnd },
        OR: [{ endsAt: null }, { endsAt: { gt: dayStart } }],
      },
      select: { id: true, startsAt: true, endsAt: true },
    }),
    database.workerTransfer.findFirst({
      where: {
        businessId: opts.businessId,
        workerId: opts.workerId,
        destinationLocationId: opts.locationId,
        status: "APPROVED",
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { id: true, startsAt: true, endsAt: true },
    }),
    database.workerShift.findMany({
      where: {
        businessId: opts.businessId,
        workerId: opts.workerId,
        locationId: opts.locationId,
        OR: [
          { recurrenceKind: "DAILY" },
          { recurrenceKind: "WEEKLY", dayOfWeek: weekday },
        ],
        AND: [
          {
            OR: [
              { effectiveFrom: null },
              { effectiveFrom: { lte: calendarDate } },
            ],
          },
          {
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: calendarDate } }],
          },
        ],
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        dayOfWeek: true,
        effectiveFrom: true,
        effectiveTo: true,
        recurrenceKind: true,
        recurrenceInterval: true,
        recurrenceAnchor: true,
        isPlannerOverride: true,
        createdAt: true,
        breakMode: true,
      },
    }),
    database.workerBreak.findMany({
      where: {
        businessId: opts.businessId,
        workerId: opts.workerId,
        locationId: opts.locationId,
        OR: [
          { workerShiftId: null, dayOfWeek: weekday },
          { workerShiftId: { not: null } },
        ],
      },
      select: {
        startsAt: true,
        endsAt: true,
        workerShiftId: true,
      },
    }),
    database.workerScheduleException.findMany({
      where: {
        workerId: opts.workerId,
        businessId: opts.businessId,
        OR: [{ locationId: null }, { locationId: opts.locationId }],
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
    database.locationClosure.findMany({
      where: {
        locationId: opts.locationId,
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
    database.appointment.findMany({
      where: {
        workerId: opts.workerId,
        businessId: opts.businessId,
        status: { in: BLOCKING_STATUSES },
        startTime: {
          lt: addMinutes(dayEnd, MAX_SLOT_INTERVAL_MINUTES),
        },
        endTime: {
          gt: addMinutes(dayStart, -MAX_SLOT_INTERVAL_MINUTES),
        },
        ...(opts.excludeAppointmentId
          ? { id: { not: opts.excludeAppointmentId } }
          : {}),
      },
      select: {
        startTime: true,
        endTime: true,
        serviceId: true,
        unattendedStartsAt: true,
        unattendedEndsAt: true,
      },
      orderBy: { startTime: "asc" },
    }),
    opts.respectWaitlistHolds
      ? database.waitlistOffer.findMany({
          where: {
            workerId: opts.workerId,
            businessId: opts.businessId,
            locationId: opts.locationId,
            status: "PENDING",
            holdsSlot: true,
            expiresAt: { gt: opts.now ?? new Date() },
            startTime: { lt: dayEnd },
            endTime: { gt: dayStart },
            ...(opts.excludeWaitlistOfferId
              ? { id: { not: opts.excludeWaitlistOfferId } }
              : {}),
          },
          select: { startTime: true, endTime: true },
        })
      : Promise.resolve([]),
  ]);

  const workerService = workerServices.find(
    (entry) => entry.serviceId === opts.serviceId,
  );
  const locationService = workerService?.service.locations[0];
  if (
    !workerService ||
    !locationService ||
    locationService.enabled === false ||
    (!regularAssignment && !temporaryTransfer)
  ) {
    return [];
  }
  const duration =
    opts.durationOverride ??
    workerService.customDuration ??
    locationService.durationOverride ??
    workerService.service.duration;
  const effectiveSlotInterval = (service: (typeof workerServices)[number]) =>
    service.locationSettings?.[0]?.slotIntervalMinutes ??
    service.service.locations[0]?.slotIntervalMinutes ??
    settings.slotIntervalMinutes;
  const slotIntervalMinutes = effectiveSlotInterval(workerService);
  // Resolved per candidate start so the same rule always lands on the concrete
  // instants that get snapshotted onto the appointment. A duration override
  // that leaves the worker no time to come back drops the window entirely.
  const unattendedWindowAt = (start: Date) =>
    resolveUnattendedWindow({
      startTime: start,
      durationMinutes: duration,
      rule: {
        unattendedOffsetMinutes: workerService.service.unattendedOffsetMinutes,
        unattendedDurationMinutes:
          workerService.service.unattendedDurationMinutes,
      },
    });
  if (!Number.isInteger(duration) || duration <= 0 || duration > 24 * 60) {
    throw new SchedulingError(
      "INVALID_DURATION",
      "The configured service duration must be between 1 and 1440 minutes.",
    );
  }
  const shortestServiceMinutes = Math.min(
    ...workerServices
      .filter((entry) => entry.service.locations[0]?.enabled !== false)
      .map(
        (entry) =>
          entry.customDuration ??
          entry.service.locations[0]?.durationOverride ??
          entry.service.duration,
      )
      .filter(
        (serviceDuration) =>
          Number.isInteger(serviceDuration) && serviceDuration > 0,
      ),
  );

  const activeShifts = effectiveShiftRulesForDate(shifts, opts.date);
  const openingHour = settings.openingHours.find(
    (entry) => entry.dayOfWeek === weekday,
  );
  if (!openingHour || openingHour.isClosed || activeShifts.length === 0)
    return [];

  const businessIntervals = clockIntervalsToInstants(
    opts.date,
    settings.timezone,
    [{ startsAt: openingHour.opensAt, endsAt: openingHour.closesAt }],
  );
  const shiftIntervals = clockIntervalsToInstants(
    opts.date,
    settings.timezone,
    activeShifts,
  );
  const activeShiftIds = new Set(activeShifts.map((shift) => shift.id));
  const appliesDefaultBreaks = activeShifts.some(
    (shift) => shift.breakMode == null || shift.breakMode === "INHERIT",
  );
  const applicableBreaks = breaks.filter((entry) =>
    entry.workerShiftId == null
      ? appliesDefaultBreaks
      : activeShiftIds.has(entry.workerShiftId),
  );
  const breakIntervals = clockIntervalsToInstants(
    opts.date,
    settings.timezone,
    applicableBreaks,
  );
  const unavailableIntervals: Interval[] = [
    ...breakIntervals,
    ...waitlistHolds.map((hold) => ({
      start: hold.startTime,
      end: hold.endTime,
    })),
    ...exceptions.map((entry) => ({
      start: entry.startsAt,
      end: entry.endsAt,
    })),
    ...closures.map((entry) => ({ start: entry.startsAt, end: entry.endsAt })),
    ...(opts.allowAppointmentOverlap
      ? []
      : appointments.flatMap((entry) => {
          const appointmentService = workerServices.find(
            (service) => service.serviceId === entry.serviceId,
          );
          const appointmentInterval = appointmentService
            ? effectiveSlotInterval(appointmentService)
            : settings.slotIntervalMinutes;
          const separationMinutes = Math.max(
            slotIntervalMinutes,
            appointmentInterval,
          );
          // A "mjesto za međutermin" is left free by blocking only the work on
          // either side of it. Availability is still built by subtracting, so
          // breaks, absences, closures and shift edges keep applying to the
          // freed stretch exactly as they do everywhere else -- and both of its
          // edges are a real handover between two clients, so each one earns
          // the same separation as any other appointment boundary.
          return occupiedIntervals(entry).map((interval) => ({
            start: addMinutes(interval.start, -separationMinutes),
            end: addMinutes(interval.end, separationMinutes),
          }));
        })),
  ];

  const locationEligibilityIntervals: Interval[] = [
    ...(regularAssignment
      ? [
          {
            start:
              regularAssignment.startsAt > dayStart
                ? regularAssignment.startsAt
                : dayStart,
            end:
              regularAssignment.endsAt && regularAssignment.endsAt < dayEnd
                ? regularAssignment.endsAt
                : dayEnd,
          },
        ]
      : []),
    ...(temporaryTransfer
      ? [
          {
            start:
              temporaryTransfer.startsAt > dayStart
                ? temporaryTransfer.startsAt
                : dayStart,
            end:
              temporaryTransfer.endsAt < dayEnd
                ? temporaryTransfer.endsAt
                : dayEnd,
          },
        ]
      : []),
  ];
  const scheduledIntervals = intersectIntervals(
    businessIntervals,
    shiftIntervals,
  );
  const workingIntervals = intersectIntervals(
    scheduledIntervals,
    locationEligibilityIntervals,
  );
  const freeIntervals = subtractIntervals(
    workingIntervals,
    unavailableIntervals,
  );
  const now = opts.now ?? new Date();
  const earliestStart = addMinutes(now, settings.minimumLeadMinutes);
  const horizonEnd = addMinutes(now, settings.bookingHorizonDays * 24 * 60);
  const step = opts.stepMinutesOverride ?? slotIntervalMinutes;
  const slots: SlotCandidate[] = [];
  const bookedMinutes = bookedMinutesInDay(appointments, dayStart, dayEnd);

  for (const interval of freeIntervals) {
    const containingWorkingInterval = workingIntervals.find(
      (workingInterval) =>
        interval.start >= workingInterval.start &&
        interval.end <= workingInterval.end,
    );
    const hasOptimizationAnchor = Boolean(
      containingWorkingInterval &&
      unavailableIntervals.some((unavailableInterval) =>
        intervalsOverlap(containingWorkingInterval, unavailableInterval),
      ),
    );
    const intervalStartsAfterBlock = unavailableIntervals.some(
      (unavailableInterval) =>
        unavailableInterval.end.getTime() === interval.start.getTime(),
    );
    const intervalEndsBeforeBlock = unavailableIntervals.some(
      (unavailableInterval) =>
        unavailableInterval.start.getTime() === interval.end.getTime(),
    );

    for (
      let start = new Date(interval.start);
      addMinutes(start, duration) <= interval.end;
      start = addMinutes(start, step)
    ) {
      const end = addMinutes(start, duration);
      if (
        !opts.ignoreBookingWindow &&
        (start < earliestStart || start > horizonEnd)
      ) {
        continue;
      }
      const unattended = unattendedWindowAt(start);
      slots.push({
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        timeZone: settings.timezone,
        workerId: opts.workerId,
        duration,
        price:
          workerService.customPrice ??
          locationService.priceOverride ??
          workerService.service.price,
        unattendedStartsAt:
          unattended?.unattendedStartsAt.toISOString() ?? null,
        unattendedEndsAt: unattended?.unattendedEndsAt.toISOString() ?? null,
        quality: measureSlotQuality({
          intervalStart: interval.start,
          intervalEnd: interval.end,
          start,
          end,
          shortestServiceMinutes,
          bookedMinutes,
          hasOptimizationAnchor,
          intervalStartsAfterBlock,
          intervalEndsBeforeBlock,
          workerId: opts.workerId,
        }),
      });
      if (opts.maxSlots && slots.length >= opts.maxSlots) return slots;
    }
  }

  return slots;
}

export async function generateSlots(
  opts: SlotOptions,
): Promise<GeneratedSlot[]> {
  const candidates = await generateSlotCandidates(opts);
  return candidates.map(({ startTime, endTime, timeZone }) => ({
    startTime,
    endTime,
    timeZone,
  }));
}

type ItineraryCandidate = {
  startTime: string;
  endTime: string;
  timeZone: string;
  segments: PublicGeneratedSegment[];
  handoffs: number;
  totalPrice: number;
  totalServiceMinutes: number;
  totalWaitMinutes: number;
  quality: SlotQuality;
};

function candidateKey(serviceId: number, workerId: number, start: number) {
  return `${serviceId}:${workerId}:${start}`;
}

function itineraryKey(candidate: ItineraryCandidate) {
  return candidate.segments
    .map(
      (segment) =>
        `${segment.serviceId}:${segment.workerId}:${segment.startTime}:${segment.endTime}`,
    )
    .join("|");
}

function compareItineraries(
  left: ItineraryCandidate,
  right: ItineraryCandidate,
): number {
  return (
    left.handoffs - right.handoffs ||
    left.quality.unfillableFragmentCount -
      right.quality.unfillableFragmentCount ||
    left.quality.unfillableMinutes - right.quality.unfillableMinutes ||
    right.quality.boundaryTouches - left.quality.boundaryTouches ||
    left.quality.bookedMinutes - right.quality.bookedMinutes ||
    left.quality.startTimeMs - right.quality.startTimeMs ||
    new Date(left.endTime).getTime() - new Date(right.endTime).getTime() ||
    itineraryKey(left).localeCompare(itineraryKey(right))
  );
}

function combineQuality(segments: SlotCandidate[]): SlotQuality {
  return {
    unfillableFragmentCount: segments.reduce(
      (total, segment) => total + segment.quality.unfillableFragmentCount,
      0,
    ),
    unfillableMinutes: segments.reduce(
      (total, segment) => total + segment.quality.unfillableMinutes,
      0,
    ),
    boundaryTouches: segments.reduce(
      (total, segment) => total + segment.quality.boundaryTouches,
      0,
    ),
    busyBoundaryTouches: segments.reduce(
      (total, segment) => total + segment.quality.busyBoundaryTouches,
      0,
    ),
    bookedMinutes: segments.reduce(
      (total, segment) => total + segment.quality.bookedMinutes,
      0,
    ),
    hasOptimizationAnchor: segments.some(
      (segment) => segment.quality.hasOptimizationAnchor,
    ),
    startTimeMs: new Date(segments[0]!.startTime).getTime(),
    workerId: segments[0]!.workerId,
  };
}

function buildBestItineraryAtStart(input: {
  serviceIds: number[];
  startTimeMs: number;
  optionsByService: Map<number, number[]>;
  candidates: Map<string, SlotCandidate>;
  maxWaitMinutes: number;
  requiredWorkerId?: number;
  sameWorkerOnly: boolean;
}): ItineraryCandidate | null {
  const memo = new Map<string, SlotCandidate[] | null>();
  const comparePaths = (
    left: SlotCandidate[],
    right: SlotCandidate[],
    previousWorkerId: number | undefined,
  ) => {
    const metrics = (path: SlotCandidate[]) => {
      let previous = previousWorkerId;
      let handoffs = 0;
      for (const candidate of path) {
        if (previous !== undefined && previous !== candidate.workerId)
          handoffs += 1;
        previous = candidate.workerId;
      }
      return {
        handoffs,
        unfillableFragmentCount: path.reduce(
          (total, candidate) =>
            total + candidate.quality.unfillableFragmentCount,
          0,
        ),
        unfillableMinutes: path.reduce(
          (total, candidate) => total + candidate.quality.unfillableMinutes,
          0,
        ),
        boundaryTouches: path.reduce(
          (total, candidate) => total + candidate.quality.boundaryTouches,
          0,
        ),
        bookedMinutes: path.reduce(
          (total, candidate) => total + candidate.quality.bookedMinutes,
          0,
        ),
        startTimeMs: new Date(path[0]!.startTime).getTime(),
        endTimeMs: new Date(path[path.length - 1]!.endTime).getTime(),
        key: path
          .map(
            (candidate) =>
              `${candidate.workerId}:${candidate.startTime}:${candidate.endTime}`,
          )
          .join("|"),
      };
    };
    const a = metrics(left);
    const b = metrics(right);
    return (
      a.handoffs - b.handoffs ||
      a.unfillableFragmentCount - b.unfillableFragmentCount ||
      a.unfillableMinutes - b.unfillableMinutes ||
      b.boundaryTouches - a.boundaryTouches ||
      a.bookedMinutes - b.bookedMinutes ||
      a.startTimeMs - b.startTimeMs ||
      a.endTimeMs - b.endTimeMs ||
      a.key.localeCompare(b.key)
    );
  };

  const search = (
    sequence: number,
    nextStartMs: number,
    firstWorkerId: number | undefined,
    previousWorkerId: number | undefined,
  ): SlotCandidate[] | null => {
    const serviceId = input.serviceIds[sequence];
    if (serviceId === undefined) return [];
    const memoKey = [
      sequence,
      nextStartMs,
      firstWorkerId ?? 0,
      previousWorkerId ?? 0,
    ].join(":");
    if (memo.has(memoKey)) return memo.get(memoKey) ?? null;
    const workerIds = input.requiredWorkerId
      ? [input.requiredWorkerId]
      : input.sameWorkerOnly && firstWorkerId
        ? [firstWorkerId]
        : (input.optionsByService.get(serviceId) ?? []);
    const waitStarts =
      sequence === 0
        ? [nextStartMs]
        : Array.from(
            { length: input.maxWaitMinutes + 1 },
            (_, wait) => nextStartMs + wait * 60_000,
          );
    let best: SlotCandidate[] | null = null;
    for (const workerId of workerIds) {
      for (const startTimeMs of waitStarts) {
        const candidate = input.candidates.get(
          candidateKey(serviceId, workerId, startTimeMs),
        );
        if (!candidate) continue;
        const suffix = search(
          sequence + 1,
          new Date(candidate.endTime).getTime(),
          firstWorkerId ?? workerId,
          workerId,
        );
        if (!suffix) continue;
        const path = [candidate, ...suffix];
        if (!best || comparePaths(path, best, previousWorkerId) < 0) {
          best = path;
        }
      }
    }
    memo.set(memoKey, best);
    return best;
  };

  const selected = search(0, input.startTimeMs, undefined, undefined);
  if (!selected?.length) return null;
  const first = selected[0]!;
  const last = selected[selected.length - 1]!;
  const segments = selected.map((candidate, index) => ({
    serviceId: input.serviceIds[index]!,
    workerId: candidate.workerId,
    startTime: candidate.startTime,
    endTime: candidate.endTime,
    timeZone: candidate.timeZone,
    duration: candidate.duration,
    price: candidate.price,
    unattendedStartsAt: candidate.unattendedStartsAt,
    unattendedEndsAt: candidate.unattendedEndsAt,
  }));
  const handoffs = segments.reduce(
    (total, segment, index) =>
      total +
      Number(index > 0 && segments[index - 1]!.workerId !== segment.workerId),
    0,
  );
  const totalServiceMinutes = selected.reduce(
    (total, candidate) => total + candidate.duration,
    0,
  );
  return {
    startTime: first.startTime,
    endTime: last.endTime,
    timeZone: first.timeZone,
    segments,
    handoffs,
    totalPrice: selected.reduce(
      (total, candidate) => total + candidate.price,
      0,
    ),
    totalServiceMinutes,
    totalWaitMinutes:
      Math.round(
        (new Date(last.endTime).getTime() -
          new Date(first.startTime).getTime()) /
          60_000,
      ) - totalServiceMinutes,
    quality: combineQuality(selected),
  };
}

async function generatePublicSlotCandidates(opts: PublicSlotOptions): Promise<{
  candidates: ItineraryCandidate[];
  mode: OnlineBookingSlotMode;
}> {
  if (!isValidBusinessDate(opts.date)) {
    throw new SchedulingError(
      "INVALID_DATE",
      "Date must be a real YYYY-MM-DD date.",
    );
  }

  const database = opts.database ?? prisma;
  const settings = await getSettings(
    opts.businessId,
    opts.locationId,
    database,
  );
  if (
    opts.serviceIds.length === 0 ||
    opts.serviceIds.length > 6 ||
    new Set(opts.serviceIds).size !== opts.serviceIds.length
  ) {
    throw new SchedulingError(
      "NOT_CONFIGURED",
      "Choose between one and six different services.",
    );
  }
  const multiServiceMode = settings.multiServiceBookingMode;
  if (multiServiceMode === "SINGLE_SERVICE" && opts.serviceIds.length > 1) {
    throw new SchedulingError(
      "NOT_CONFIGURED",
      "This location accepts one service per online booking.",
    );
  }

  const qualifications = await database.workerService.findMany({
    where: {
      serviceId: { in: opts.serviceIds },
      ...(opts.workerId ? { workerId: opts.workerId } : {}),
      worker: { businessId: opts.businessId, status: "ACTIVE" },
      service: {
        businessId: opts.businessId,
        archivedAt: null,
        locations: {
          some: {
            businessId: opts.businessId,
            locationId: opts.locationId,
            enabled: true,
          },
        },
      },
    },
    select: { serviceId: true, workerId: true },
    orderBy: [{ serviceId: "asc" }, { workerId: "asc" }],
  });
  const optionsByService = new Map<number, number[]>();
  for (const serviceId of opts.serviceIds) optionsByService.set(serviceId, []);
  for (const qualification of qualifications) {
    optionsByService.get(qualification.serviceId)?.push(qualification.workerId);
  }
  if (
    [...optionsByService.values()].some((workerIds) => workerIds.length === 0)
  ) {
    return {
      mode: settings.onlineBookingSlotMode as OnlineBookingSlotMode,
      candidates: [],
    };
  }

  const serviceWorkerPairs = [...optionsByService.entries()].flatMap(
    ([serviceId, workerIds]) =>
      workerIds.map((workerId) => ({ serviceId, workerId })),
  );
  const cachedDatabases = new Map(
    [...new Set(serviceWorkerPairs.map((pair) => pair.workerId))].map(
      (workerId) => [workerId, withSchedulingRequestCache(database)],
    ),
  );
  const allGroups = await Promise.all(
    serviceWorkerPairs.map(({ serviceId, workerId }) =>
      generateSlotCandidates(
        {
          ...opts,
          serviceId,
          workerId,
          maxSlots: undefined,
          stepMinutesOverride: 1,
          respectWaitlistHolds: true,
          database: cachedDatabases.get(workerId) ?? database,
        },
        settings,
      ),
    ),
  );
  const candidateLookup = new Map<string, SlotCandidate>();
  allGroups.forEach((group, index) => {
    const pair = serviceWorkerPairs[index]!;
    for (const candidate of group) {
      candidateLookup.set(
        candidateKey(
          pair.serviceId,
          pair.workerId,
          new Date(candidate.startTime).getTime(),
        ),
        candidate,
      );
    }
  });

  const firstServiceId = opts.serviceIds[0]!;
  const firstGroups = await Promise.all(
    (optionsByService.get(firstServiceId) ?? []).map((workerId) =>
      generateSlotCandidates(
        {
          ...opts,
          serviceId: firstServiceId,
          workerId,
          maxSlots: undefined,
          respectWaitlistHolds: true,
          database: cachedDatabases.get(workerId) ?? database,
        },
        settings,
      ),
    ),
  );
  const starts = [
    ...new Set(
      firstGroups.flat().map((slot) => new Date(slot.startTime).getTime()),
    ),
  ].sort((left, right) => left - right);
  const requiresSameWorker =
    Boolean(opts.workerId) ||
    multiServiceMode === "SAME_WORKER" ||
    multiServiceMode === "PREFER_SAME_WORKER";
  const build = (sameWorkerOnly: boolean) =>
    starts
      .map((startTimeMs) =>
        buildBestItineraryAtStart({
          serviceIds: opts.serviceIds,
          startTimeMs,
          optionsByService,
          candidates: candidateLookup,
          maxWaitMinutes: settings.maxInterServiceWaitMinutes,
          requiredWorkerId: opts.workerId,
          sameWorkerOnly,
        }),
      )
      .filter((candidate): candidate is ItineraryCandidate =>
        Boolean(candidate),
      );

  let itineraries: ItineraryCandidate[];
  if (!opts.workerId && multiServiceMode === "ALLOW_DIFFERENT_WORKERS") {
    const sameWorkerByStart = new Map(
      build(true).map((candidate) => [candidate.startTime, candidate]),
    );
    itineraries = starts
      .map((startTimeMs) => {
        const startTime = new Date(startTimeMs).toISOString();
        return (
          sameWorkerByStart.get(startTime) ??
          buildBestItineraryAtStart({
            serviceIds: opts.serviceIds,
            startTimeMs,
            optionsByService,
            candidates: candidateLookup,
            maxWaitMinutes: settings.maxInterServiceWaitMinutes,
            sameWorkerOnly: false,
          })
        );
      })
      .filter((candidate): candidate is ItineraryCandidate =>
        Boolean(candidate),
      );
  } else {
    itineraries = build(requiresSameWorker);
    if (
      !opts.workerId &&
      multiServiceMode === "PREFER_SAME_WORKER" &&
      itineraries.length === 0
    ) {
      itineraries = build(false);
    }
  }
  const mode = settings.onlineBookingSlotMode as OnlineBookingSlotMode;
  const candidatesByStart = new Map<number, ItineraryCandidate>();
  for (const candidate of itineraries) {
    if (!shouldExposeOnlineSlot(mode, candidate.quality)) continue;
    const startTime = new Date(candidate.startTime).getTime();
    const current = candidatesByStart.get(startTime);
    if (!current || compareItineraries(candidate, current) < 0) {
      candidatesByStart.set(startTime, candidate);
    }
  }
  return {
    mode,
    candidates: [...candidatesByStart.values()].sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    ),
  };
}

export async function generatePublicSlots(
  opts: PublicSlotOptions,
): Promise<PublicGeneratedSlot[]> {
  const { candidates, mode } = await generatePublicSlotCandidates(opts);
  const recommended = new Set(
    mode === "REDUCE_GAPS"
      ? [...candidates]
          .filter((candidate) => candidate.quality.hasOptimizationAnchor)
          .sort(compareItineraries)
          .slice(0, 6)
          .map(itineraryKey)
      : [],
  );

  const visibleCandidates = opts.maxSlots
    ? candidates.slice(0, opts.maxSlots)
    : candidates;
  return visibleCandidates.map((candidate) => ({
    startTime: candidate.startTime,
    endTime: candidate.endTime,
    timeZone: candidate.timeZone,
    workerId: candidate.segments[0]!.workerId,
    recommended: recommended.has(itineraryKey(candidate)),
    totalPrice: candidate.totalPrice,
    totalServiceMinutes: candidate.totalServiceMinutes,
    totalWaitMinutes: candidate.totalWaitMinutes,
    segments: candidate.segments,
  }));
}

export async function resolveRequestedPublicItinerary(input: {
  businessId: string;
  locationId: string;
  serviceIds: number[];
  startTime: Date;
  requestedSegments: Array<{
    serviceId: number;
    workerId: number;
    startTime: Date;
    endTime: Date;
  }>;
  workerId?: number;
  database?: SchedulingDatabase;
  /** Set when a waiting client claims their own offer, so its hold is ignored. */
  excludeWaitlistOfferId?: string;
}): Promise<PublicGeneratedSlot> {
  const database = input.database ?? prisma;
  const settings = await getSettings(
    input.businessId,
    input.locationId,
    database,
  );
  const date = formatInTimeZone(
    input.startTime,
    settings.timezone,
    "yyyy-MM-dd",
  );
  const slots = await generatePublicSlots({
    businessId: input.businessId,
    locationId: input.locationId,
    serviceIds: input.serviceIds,
    workerId: input.workerId,
    date,
    database,
    excludeWaitlistOfferId: input.excludeWaitlistOfferId,
  });
  const requestedKey = input.requestedSegments
    .map(
      (segment) =>
        `${segment.serviceId}:${segment.workerId}:${segment.startTime.toISOString()}:${segment.endTime.toISOString()}`,
    )
    .join("|");
  const selected = slots.find(
    (slot) =>
      new Date(slot.startTime).getTime() === input.startTime.getTime() &&
      slot.segments
        .map(
          (segment) =>
            `${segment.serviceId}:${segment.workerId}:${segment.startTime}:${segment.endTime}`,
        )
        .join("|") === requestedKey,
  );
  if (!selected) {
    throw new SchedulingError(
      "NOT_AVAILABLE",
      "The selected service itinerary is no longer available.",
    );
  }
  return selected;
}

export async function resolveRequestedSlot(input: {
  businessId: string;
  locationId: string;
  workerId: number;
  serviceId: number;
  startTime: Date;
  endTime?: Date;
  allowAppointmentOverlap?: boolean;
  excludeAppointmentId?: string;
  ignoreBookingWindow?: boolean;
  enforcePublicSlotPolicy?: boolean;
  /** See `SlotOptions.allowArchivedService`. */
  allowArchivedService?: boolean;
  database?: SchedulingDatabase;
}): Promise<SlotResolution> {
  if (Number.isNaN(input.startTime.getTime())) {
    throw new SchedulingError(
      "INVALID_TIME",
      "The requested start time is invalid.",
    );
  }

  const requestedDuration = input.endTime
    ? (input.endTime.getTime() - input.startTime.getTime()) / 60_000
    : undefined;
  if (
    requestedDuration !== undefined &&
    (!Number.isInteger(requestedDuration) ||
      requestedDuration <= 0 ||
      requestedDuration > 24 * 60)
  ) {
    throw new SchedulingError(
      "INVALID_DURATION",
      "The requested appointment duration must be between 1 and 1440 whole minutes.",
    );
  }

  const database = input.database ?? prisma;
  const settings = await getSettings(
    input.businessId,
    input.locationId,
    database,
  );
  const date = formatInTimeZone(
    input.startTime,
    settings.timezone,
    "yyyy-MM-dd",
  );
  const slotOptions = {
    businessId: input.businessId,
    locationId: input.locationId,
    workerId: input.workerId,
    serviceId: input.serviceId,
    date,
    excludeAppointmentId: input.excludeAppointmentId,
    ignoreBookingWindow: input.ignoreBookingWindow,
    durationOverride: requestedDuration,
    allowAppointmentOverlap: input.allowAppointmentOverlap,
    allowArchivedService: input.allowArchivedService,
    database,
  };
  const candidates = input.enforcePublicSlotPolicy
    ? (
        await generatePublicSlotCandidates({
          ...slotOptions,
          serviceIds: [input.serviceId],
        })
      ).candidates.map((candidate) => ({
        ...candidate.segments[0]!,
        quality: candidate.quality,
      }))
    : await generateSlotCandidates(slotOptions, settings);
  const selected = candidates.find(
    (slot) => new Date(slot.startTime).getTime() === input.startTime.getTime(),
  );

  if (!selected) {
    const qualification = await database.workerService.findFirst({
      where: {
        workerId: input.workerId,
        serviceId: input.serviceId,
        worker: { businessId: input.businessId, status: "ACTIVE" },
        service: {
          businessId: input.businessId,
          ...(input.allowArchivedService ? {} : { archivedAt: null }),
          locations: {
            some: {
              businessId: input.businessId,
              locationId: input.locationId,
              enabled: true,
            },
          },
        },
      },
      select: { id: true },
    });
    if (!qualification) {
      throw new SchedulingError(
        "NOT_QUALIFIED",
        "The selected employee does not offer this service.",
      );
    }
    throw new SchedulingError(
      "NOT_AVAILABLE",
      "The selected time is no longer available.",
    );
  }

  return {
    startTime: selected.startTime,
    endTime: selected.endTime,
    timeZone: selected.timeZone,
    duration: selected.duration,
    price: selected.price,
    unattendedStartsAt: selected.unattendedStartsAt,
    unattendedEndsAt: selected.unattendedEndsAt,
  };
}
