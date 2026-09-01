import type { AppointmentStatus, Prisma } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { adminPath } from "~/lib/admin/routes";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS, type Permission } from "~/lib/authorization/permissions";
import {
  appointmentReadWhere,
  visibleWorkerWhere,
} from "~/lib/authorization/scopes";
import { buildAttentionItems } from "~/lib/dashboard/attention";
import { minutesIn, rosterForDate } from "~/lib/dashboard/capacity";
import { timeLabel } from "~/lib/dashboard/labels";
import {
  emailAutomationFromSettings,
  reminderLeadLabel,
} from "~/lib/email/automation";
import type {
  DashboardOverview,
  OverviewLoadDay,
  OverviewLocationRow,
  OverviewTeamMember,
  OverviewVisit,
} from "~/lib/dashboard/types";
import type { DashboardContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { addCalendarDays } from "~/lib/scheduling/calendarRange";
import {
  isStickyAppointmentStatus,
  resolveAppointmentStatus,
} from "~/lib/scheduling/appointmentStatus";
import {
  WAITLIST_MODE_LABELS,
  WAITLIST_SETTINGS_SELECT,
  waitlistSettingsFrom,
} from "~/lib/waitlist/settings";

/**
 * Everything the overview page shows, in one permission-aware read.
 *
 * The page is the first screen of the day for three different people, so the
 * shape is deliberately flat: each card receives a ready-made slice and renders
 * it without asking further questions. What a viewer may not see is never
 * loaded rather than hidden in the UI -- `appointmentReadWhere` already knows
 * whether this actor sees the whole location or only their own column.
 */

/** Everything that still occupies a chair: not cancelled, not a no-show. */
const LIVE_STATUSES: AppointmentStatus[] = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_PROGRESS",
  "COMPLETED",
];

const CANCELLED_STATUSES: AppointmentStatus[] = [
  "CANCELLED_CLIENT",
  "CANCELLED_SALON",
];

const LOAD_HORIZON_DAYS = 14;

const ABSENCE_LABELS: Record<string, string> = {
  VACATION: "Godišnji odmor",
  SICKNESS: "Bolovanje",
  TIME_OFF: "Slobodan dan",
  TRAINING: "Edukacija",
};

type SegmentRow = {
  id: string;
  bookingId: string | null;
  name: string;
  phone: string;
  email: string | null;
  startTime: Date;
  endTime: Date;
  status: AppointmentStatus;
  price: number | null;
  locationId: string;
  service: { name: string };
  worker: { id: number; user: { name: string | null } };
  location: { name: string };
};

const SEGMENT_SELECT = {
  id: true,
  bookingId: true,
  name: true,
  phone: true,
  email: true,
  startTime: true,
  endTime: true,
  status: true,
  price: true,
  locationId: true,
  service: { select: { name: true } },
  worker: { select: { id: true, user: { select: { name: true } } } },
  location: { select: { name: true } },
} satisfies Prisma.AppointmentSelect;

/** A multi-service booking is several rows but still one arrival. */
function visitKey(segment: { id: string; bookingId: string | null }) {
  return segment.bookingId ?? `legacy:${segment.id}`;
}

function segmentMinutes(segment: { startTime: Date; endTime: Date }) {
  return (segment.endTime.getTime() - segment.startTime.getTime()) / 60_000;
}

/**
 * A visit is one client sitting down, which may be several appointments under
 * one booking. Its status is resolved once, at the end, against the grouped
 * span: a two-service booking reads "U tijeku" from the first minute of the
 * first service to the last of the second, not per segment.
 */
function groupVisits(segments: SegmentRow[], now: Date): OverviewVisit[] {
  const visits = new Map<string, OverviewVisit>();
  for (const segment of segments) {
    const key = visitKey(segment);
    const workerName = segment.worker.user.name ?? "Djelatnik";
    const existing = visits.get(key);
    if (!existing) {
      visits.set(key, {
        id: key,
        clientName: segment.name,
        phone: segment.phone,
        hasEmail: Boolean(segment.email),
        serviceNames: [segment.service.name],
        workerNames: [workerName],
        startTime: segment.startTime.toISOString(),
        endTime: segment.endTime.toISOString(),
        status: segment.status,
        price: segment.price ?? 0,
        locationId: segment.locationId,
        locationName: segment.location.name,
      });
      continue;
    }
    existing.serviceNames.push(segment.service.name);
    if (!existing.workerNames.includes(workerName)) {
      existing.workerNames.push(workerName);
    }
    existing.price += segment.price ?? 0;
    const start = segment.startTime.toISOString();
    const end = segment.endTime.toISOString();
    if (start < existing.startTime) existing.startTime = start;
    if (end > existing.endTime) existing.endTime = end;
    // A cancellation on any segment speaks for the whole visit, and the clock
    // must not override it, so it has to survive the grouping.
    if (isStickyAppointmentStatus(segment.status)) {
      existing.status = segment.status;
    }
  }
  return [...visits.values()]
    .map((visit) => ({
      ...visit,
      status: resolveAppointmentStatus(visit, now),
    }))
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
}

function distinctVisits(segments: { id: string; bookingId: string | null }[]) {
  return new Set(segments.map(visitKey)).size;
}

export async function getDashboardOverview(
  context: DashboardContext,
  now = new Date(),
): Promise<DashboardOverview> {
  const businessId = context.business.id;
  const activeLocation = context.activeLocation;
  const scopedLocations = activeLocation ? [activeLocation] : context.locations;
  const timezone = activeLocation?.timezone ?? context.business.timezone;
  const locationSlug = activeLocation?.slug ?? "all";
  const base = adminPath(context.business.slug, locationSlug);
  const path = (suffix: string) =>
    adminPath(context.business.slug, locationSlug, suffix);

  const todayDate = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const zoned = (date: string) => fromZonedTime(`${date}T00:00:00`, timezone);
  const dayStart = zoned(todayDate);
  const dayEnd = zoned(addCalendarDays(todayDate, 1));
  const horizonEnd = zoned(addCalendarDays(todayDate, LOAD_HORIZON_DAYS));
  const lastWeekStart = zoned(addCalendarDays(todayDate, -7));
  const lastWeekEnd = zoned(addCalendarDays(todayDate, -6));
  const weekday = new Date(`${todayDate}T00:00:00.000Z`).getUTCDay();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
  const nextDay = new Date(now.getTime() + 24 * 60 * 60_000);

  const locationIdsWith = (permission: Permission) =>
    scopedLocations
      .filter((location) =>
        hasPermission(context.actor, permission, {
          businessId,
          locationId: location.id,
        }),
      )
      .map((location) => location.id);

  const allAppointmentLocationIds = locationIdsWith(
    PERMISSIONS.APPOINTMENTS_VIEW_ALL,
  );
  const scheduleLocationIds = locationIdsWith(PERMISSIONS.SCHEDULES_VIEW);
  const waitlistLocationIds = locationIdsWith(PERMISSIONS.WAITLIST_VIEW);
  const transferLocationIds = locationIdsWith(PERMISSIONS.TRANSFERS_APPROVE);
  const can = {
    viewAllAppointments: allAppointmentLocationIds.length > 0,
    viewWaitlist: waitlistLocationIds.length > 0,
    viewSchedules: scheduleLocationIds.length > 0,
    viewClients: locationIdsWith(PERMISSIONS.CLIENTS_VIEW).length > 0,
    viewWorkers: locationIdsWith(PERMISSIONS.WORKERS_VIEW).length > 0,
    manageServices: locationIdsWith(PERMISSIONS.SERVICES_MANAGE).length > 0,
    approveTransfers: transferLocationIds.length > 0,
  };
  const isPersonalView =
    !can.viewAllAppointments && context.actor.workerId !== null;

  const appointmentWhere = appointmentReadWhere(context);
  const workerWhere = visibleWorkerWhere(context);
  /**
   * Bookings and reminders are read per location rather than per appointment,
   * so they are only counted where the actor may see the whole location.
   */
  const bookingScope = {
    businessId,
    locationId: { in: allAppointmentLocationIds },
  };

  const [
    todaySegments,
    upcomingSegments,
    loadSegments,
    lastWeekSegments,
    workers,
    absences,
    waitlistOpenByLocation,
    pendingOffers,
    offersSentToday,
    waitlistFilled30d,
    pendingTransfers,
    remindersSentToday,
    legacyRemindersSentToday,
    remindersQueued,
    legacyRemindersQueued,
    onlineBookingsToday,
    newClients7d,
    businessSettings,
    locationSettings,
    openingHour,
    shiftRules,
    shiftBreaks,
  ] = await Promise.all([
    prisma.appointment.findMany({
      relationLoadStrategy: "join",
      where: { ...appointmentWhere, startTime: { gte: dayStart, lt: dayEnd } },
      orderBy: { startTime: "asc" },
      take: 500,
      select: SEGMENT_SELECT,
    }),
    prisma.appointment.findMany({
      relationLoadStrategy: "join",
      where: {
        ...appointmentWhere,
        startTime: { gte: dayEnd, lt: horizonEnd },
        status: { in: LIVE_STATUSES },
      },
      orderBy: { startTime: "asc" },
      take: 40,
      select: SEGMENT_SELECT,
    }),
    prisma.appointment.findMany({
      where: {
        ...appointmentWhere,
        startTime: { gte: dayStart, lt: horizonEnd },
        status: { in: LIVE_STATUSES },
      },
      take: 3000,
      select: { id: true, bookingId: true, startTime: true },
    }),
    prisma.appointment.findMany({
      where: {
        ...appointmentWhere,
        startTime: { gte: lastWeekStart, lt: lastWeekEnd },
        status: { in: LIVE_STATUSES },
      },
      take: 500,
      select: { id: true, bookingId: true },
    }),
    prisma.worker.findMany({
      relationLoadStrategy: "join",
      where: workerWhere,
      orderBy: { id: "asc" },
      take: 60,
      select: {
        id: true,
        color: true,
        user: { select: { id: true, name: true, image: true } },
      },
    }),
    scheduleLocationIds.length
      ? prisma.workerScheduleException.findMany({
          where: {
            businessId,
            locationId: { in: scheduleLocationIds },
            startsAt: { lt: dayEnd },
            endsAt: { gt: dayStart },
            worker: workerWhere,
          },
          take: 60,
          select: { workerId: true, type: true, startsAt: true, endsAt: true },
        })
      : Promise.resolve([]),
    waitlistLocationIds.length
      ? prisma.waitlistEntry.groupBy({
          by: ["locationId"],
          where: {
            businessId,
            locationId: { in: waitlistLocationIds },
            status: { in: ["ACTIVE", "OFFERED"] },
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    waitlistLocationIds.length
      ? prisma.waitlistOffer.findMany({
          where: {
            businessId,
            locationId: { in: waitlistLocationIds },
            status: "PENDING",
            expiresAt: { gt: now },
          },
          orderBy: { expiresAt: "asc" },
          take: 20,
          select: { expiresAt: true },
        })
      : Promise.resolve([]),
    waitlistLocationIds.length
      ? prisma.waitlistOffer.count({
          where: {
            businessId,
            locationId: { in: waitlistLocationIds },
            sentAt: { gte: dayStart },
          },
        })
      : Promise.resolve(0),
    waitlistLocationIds.length
      ? prisma.waitlistEntry.count({
          where: {
            businessId,
            locationId: { in: waitlistLocationIds },
            status: "BOOKED",
            closedAt: { gte: thirtyDaysAgo },
          },
        })
      : Promise.resolve(0),
    transferLocationIds.length
      ? prisma.workerTransfer.count({
          where: {
            businessId,
            status: "PENDING_APPROVAL",
            endsAt: { gt: now },
            OR: [
              { sourceLocationId: { in: transferLocationIds } },
              { destinationLocationId: { in: transferLocationIds } },
            ],
          },
        })
      : Promise.resolve(0),
    can.viewAllAppointments
      ? prisma.booking.count({
          where: { ...bookingScope, reminderSentAt: { gte: dayStart } },
        })
      : Promise.resolve(0),
    can.viewAllAppointments
      ? prisma.appointment.count({
          where: {
            ...appointmentWhere,
            bookingId: null,
            reminderSentAt: { gte: dayStart },
          },
        })
      : Promise.resolve(0),
    can.viewAllAppointments
      ? prisma.booking.count({
          where: {
            ...bookingScope,
            reminderSentAt: null,
            email: { not: null },
            startTime: { gt: now, lte: nextDay },
            status: { notIn: [...CANCELLED_STATUSES, "NO_SHOW"] },
          },
        })
      : Promise.resolve(0),
    can.viewAllAppointments
      ? prisma.appointment.count({
          where: {
            ...appointmentWhere,
            bookingId: null,
            reminderSentAt: null,
            email: { not: null },
            startTime: { gt: now, lte: nextDay },
            status: { notIn: [...CANCELLED_STATUSES, "NO_SHOW"] },
          },
        })
      : Promise.resolve(0),
    can.viewAllAppointments
      ? prisma.booking.count({
          where: { ...bookingScope, createdAt: { gte: dayStart } },
        })
      : Promise.resolve(0),
    can.viewClients
      ? prisma.client.count({
          where: {
            businessId,
            deletedAt: null,
            createdAt: { gte: sevenDaysAgo },
          },
        })
      : Promise.resolve(0),
    prisma.businessSettings.findUnique({
      where: { businessId },
      select: { currency: true, emailAutomation: true },
    }),
    activeLocation
      ? prisma.locationSettings.findUnique({
          where: { locationId: activeLocation.id },
          select: WAITLIST_SETTINGS_SELECT,
        })
      : Promise.resolve(null),
    activeLocation
      ? prisma.locationOpeningHour.findUnique({
          where: {
            locationId_dayOfWeek: {
              locationId: activeLocation.id,
              dayOfWeek: weekday,
            },
          },
          select: { opensAt: true, closesAt: true, isClosed: true },
        })
      : Promise.resolve(null),
    activeLocation && can.viewSchedules
      ? prisma.workerShift.findMany({
          where: {
            businessId,
            locationId: activeLocation.id,
            worker: workerWhere,
          },
          select: {
            id: true,
            workerId: true,
            dayOfWeek: true,
            startsAt: true,
            endsAt: true,
            effectiveFrom: true,
            effectiveTo: true,
            recurrenceKind: true,
            recurrenceInterval: true,
            recurrenceAnchor: true,
            isPlannerOverride: true,
            breakMode: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    activeLocation && can.viewSchedules
      ? prisma.workerBreak.findMany({
          where: {
            businessId,
            locationId: activeLocation.id,
            worker: workerWhere,
          },
          select: {
            workerId: true,
            workerShiftId: true,
            dayOfWeek: true,
            startsAt: true,
            endsAt: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const nowIso = now.toISOString();
  const visitsToday = groupVisits(todaySegments, now);
  const liveVisits = visitsToday.filter((visit) =>
    LIVE_STATUSES.includes(visit.status),
  );
  const remaining = liveVisits.filter(
    (visit) => visit.status !== "COMPLETED" && visit.endTime > nowIso,
  );
  const liveSegments = todaySegments.filter((segment) =>
    LIVE_STATUSES.includes(segment.status),
  );
  const bookedMinutes = liveSegments.reduce(
    (total, segment) => total + segmentMinutes(segment),
    0,
  );

  const roster =
    activeLocation && can.viewSchedules
      ? rosterForDate({
          date: todayDate,
          timezone,
          workerIds: workers.map((worker) => worker.id),
          shifts: shiftRules,
          breaks: shiftBreaks,
          absences,
          openingHour,
        })
      : null;
  const rosteredMinutes = roster
    ? [...roster.values()].reduce(
        (total, intervals) => total + minutesIn(intervals),
        0,
      )
    : null;

  const absenceByWorker = new Map(
    absences.map((absence) => [
      absence.workerId,
      ABSENCE_LABELS[absence.type] ?? "Odsutnost",
    ]),
  );
  const team = workers
    .map((worker) => {
      const intervals = roster?.get(worker.id) ?? null;
      const own = liveSegments.filter(
        (segment) => segment.worker.id === worker.id,
      );
      const next = own.find((segment) => segment.endTime > now);
      return {
        workerId: worker.id,
        name: worker.user.name ?? `Djelatnik ${worker.id}`,
        image: worker.user.image,
        color: worker.color,
        shiftLabel: intervals?.length
          ? `${timeLabel(intervals[0]!.start, timezone)}–${timeLabel(intervals.at(-1)!.end, timezone)}`
          : null,
        rosteredMinutes: intervals ? minutesIn(intervals) : null,
        bookedMinutes: own.reduce(
          (total, segment) => total + segmentMinutes(segment),
          0,
        ),
        visits: distinctVisits(own),
        nextStart: next?.startTime.toISOString() ?? null,
        absenceLabel: absenceByWorker.get(worker.id) ?? null,
        href: adminPath(
          context.business.slug,
          locationSlug,
          `djelatnici/${worker.user.id}/raspored`,
        ),
      } satisfies OverviewTeamMember;
    })
    .filter(
      (member) =>
        member.shiftLabel !== null ||
        member.visits > 0 ||
        member.absenceLabel !== null,
    )
    .sort(
      (left, right) =>
        right.visits - left.visits || left.name.localeCompare(right.name, "hr"),
    );

  const visitsByDate = new Map<string, Set<string>>();
  for (const segment of loadSegments) {
    const date = formatInTimeZone(segment.startTime, timezone, "yyyy-MM-dd");
    const bucket = visitsByDate.get(date) ?? new Set<string>();
    bucket.add(visitKey(segment));
    visitsByDate.set(date, bucket);
  }
  const load: OverviewLoadDay[] = Array.from(
    { length: LOAD_HORIZON_DAYS },
    (_, index) => {
      const date = addCalendarDays(todayDate, index);
      const midday = new Date(`${date}T12:00:00.000Z`);
      const dayOfWeek = midday.getUTCDay();
      return {
        date,
        weekday: new Intl.DateTimeFormat("hr-HR", {
          weekday: "short",
          timeZone: "UTC",
        })
          .format(midday)
          .replace(".", ""),
        dayLabel: formatInTimeZone(midday, "UTC", "dd.MM."),
        visits: visitsByDate.get(date)?.size ?? 0,
        isToday: index === 0,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      };
    },
  );

  const waitlistByLocation = new Map(
    waitlistOpenByLocation.map((row) => [row.locationId, row._count._all]),
  );
  const waitlistOpen = [...waitlistByLocation.values()].reduce(
    (total, count) => total + count,
    0,
  );
  const locations: OverviewLocationRow[] = activeLocation
    ? []
    : context.locations
        .map((location) => {
          const own = liveVisits.filter(
            (visit) => visit.locationId === location.id,
          );
          return {
            id: location.id,
            name: location.name,
            href: adminPath(context.business.slug, location.slug),
            visits: own.length,
            remaining: own.filter(
              (visit) => visit.status !== "COMPLETED" && visit.endTime > nowIso,
            ).length,
            revenue: own.reduce((total, visit) => total + visit.price, 0),
            waitlistOpen: waitlistByLocation.get(location.id) ?? 0,
          };
        })
        .sort((left, right) => right.visits - left.visits);

  const noShowVisits = visitsToday.filter(
    (visit) => visit.status === "NO_SHOW",
  );
  const pendingConfirmation = remaining.filter(
    (visit) => visit.status === "PENDING",
  );
  const unreachable = remaining.filter((visit) => !visit.hasEmail);

  const attention = buildAttentionItems({
    timezone,
    path,
    pendingConfirmation,
    pendingOffers,
    pendingTransfers,
    noShowVisits,
    unreachable,
    absences: absences.map((absence) => ({
      label: ABSENCE_LABELS[absence.type] ?? "Odsutnost",
    })),
    waitlistOpen,
  });

  const automationSettings = emailAutomationFromSettings(
    businessSettings ?? { emailAutomation: null },
  );
  const waitlistSettings = locationSettings
    ? waitlistSettingsFrom(locationSettings)
    : null;
  const upcomingVisits = groupVisits(upcomingSegments, now);

  return {
    timezone,
    currency: businessSettings?.currency ?? "EUR",
    now: nowIso,
    todayDate,
    base,
    scopeName: activeLocation?.name ?? context.business.name,
    isAllLocations: activeLocation === null,
    isPersonalView,
    can,
    today: {
      visits: liveVisits.length,
      remaining: remaining.length,
      completed: liveVisits.filter((visit) => visit.status === "COMPLETED")
        .length,
      cancelled: visitsToday.filter((visit) =>
        CANCELLED_STATUSES.includes(visit.status),
      ).length,
      noShow: noShowVisits.length,
      revenue: liveVisits.reduce((total, visit) => total + visit.price, 0),
      bookedMinutes,
      rosteredMinutes,
      occupancy:
        rosteredMinutes && rosteredMinutes > 0
          ? Math.min(100, Math.round((bookedMinutes / rosteredMinutes) * 100))
          : null,
      lastWeekVisits: distinctVisits(lastWeekSegments),
      tomorrowVisits: load[1]?.visits ?? 0,
      isClosed:
        Boolean(activeLocation) && (!openingHour || openingHour.isClosed),
      openingLabel:
        openingHour && !openingHour.isClosed
          ? `${openingHour.opensAt}–${openingHour.closesAt}`
          : null,
    },
    agenda: remaining.length
      ? remaining.slice(0, 6)
      : upcomingVisits.slice(0, 6),
    agendaIsToday: remaining.length > 0,
    attention,
    automation: {
      remindersSentToday: remindersSentToday + legacyRemindersSentToday,
      remindersQueued: remindersQueued + legacyRemindersQueued,
      onlineBookingsToday,
      offersSentToday,
      waitlistFilled30d,
      newClients7d,
      reminderEnabled: automationSettings.sendBookingReminder,
      reminderLead: reminderLeadLabel(automationSettings.reminderLeadMinutes),
      confirmationEnabled: automationSettings.sendBookingConfirmed,
      waitlistEnabled: waitlistSettings?.waitlistEnabled ?? null,
      waitlistModeLabel: waitlistSettings
        ? WAITLIST_MODE_LABELS[waitlistSettings.waitlistMode].name
        : null,
      emailSettingsHref: path("postavke/poslovanje/email-predlosci"),
      waitlistSettingsHref: path("postavke/poslovanje/raspored"),
    },
    team,
    load,
    locations,
  };
}
