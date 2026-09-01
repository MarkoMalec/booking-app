/**
 * Fills every worker's scheduled day at one location with lifelike dummy
 * appointments.
 *
 *   npm run seed:appointments                       # dry run: prints the plan, writes nothing
 *   npm run seed:appointments -- --yes              # write it
 *   npm run seed:appointments -- --yes --keep-existing
 *   npm run seed:appointments -- --print=2026-09-07   # dump one planned day
 *   npm run seed:appointments -- --business=studio-luna --location=studio-luna-zagreb \
 *                                --from=2026-09-01 --to=2026-09-30 --seed=42 --yes
 *
 * The working day is derived exactly the way the product derives it, by reusing
 * the scheduling primitives instead of re-deducing them: location opening hours
 * clip the shift, `effectiveShiftRulesForDate` resolves which shift rows win on
 * a date (planner overrides beat the template), and breaks, schedule exceptions
 * and location closures are subtracted. Anything this script cannot fill is a
 * genuine gap in the schedule, not an artefact of a second interpretation.
 *
 * Each free interval is packed as tightly as the location's own rules allow: a
 * subset-sum over the durations the worker offers picks a sequence that fits,
 * charging each appointment the buffer the booking engine keeps around it
 * ("Zadana mreža početaka i najmanji razmak oko rezervacija"). Packing back to
 * back would look fuller but produce a month the product itself would refuse to
 * create, and every one of those appointments would be unmovable in the
 * calendar.
 *
 * Only decisions are stored in `status` -- `CONFIRMED`, or one of the
 * exceptions. "U tijeku" and "Završeno" are derived from the clock at read
 * time, so seeded data ages correctly instead of freezing at the moment it was
 * written.
 *
 * Everything written carries `SEED_KEY_PREFIX` in `idempotencyKey`, so a rerun
 * removes precisely what an earlier run wrote and nothing else. Seeded rows are
 * also stamped `reminderSentAt`, which keeps the reminder sweep
 * (`api/cron/booking-reminders`) from mailing the placeholder addresses.
 *
 * Fake data only — the names are invented and every phone and e-mail is a
 * placeholder.
 */
import { parseArgs } from "node:util";
import { AppointmentStatus } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "../src/lib/prisma.ts";
import { upsertClientFromContact } from "../src/lib/clients/clientIdentity.ts";
import {
  addCalendarDays,
  calendarRangeDates,
} from "../src/lib/scheduling/calendarRange.ts";
import {
  intersectIntervals,
  mergeIntervals,
  subtractIntervals,
  type Interval,
} from "../src/lib/scheduling/intervals.ts";
import {
  effectiveShiftRulesForDate,
  formatScheduleDate,
  weekdayForScheduleDate,
} from "../src/lib/scheduling/shiftRecurrence.ts";

const SEED_KEY_PREFIX = "seed-appointments:";
const DEFAULT_BUSINESS_SLUG = "studio-luna";
const DEFAULT_LOCATION_SLUG = "studio-luna-zagreb";
const DEFAULT_SEED = 20260901;
/** Share of adjacent appointments merged into one multi-service `Booking`. */
const BOOKING_GROUP_RATE = 0.16;
/** Share of appointments that carry a short note, the way real ones do. */
const DESCRIPTION_RATE = 0.22;
/** Share of appointments booked online without picking a worker. */
const ANY_WORKER_RATE = 0.3;
const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// Invented Croatian clientele. Contact details are deliberately fake: the phone
// tail is unique per person so `normalizeClientPhone` cannot collapse two of
// them onto one profile, and every address sits on the placeholder domain.
// ---------------------------------------------------------------------------

const CLIENT_NAMES = [
  "Ana Horvat",
  "Marija Kovačević",
  "Ivana Novak",
  "Petra Babić",
  "Lucija Marić",
  "Martina Jurić",
  "Kristina Vuković",
  "Nikolina Pavlović",
  "Sanja Knežević",
  "Antonia Šimić",
  "Dora Blažević",
  "Katarina Tomić",
  "Mirna Radić",
  "Tea Lovrić",
  "Iva Vidović",
  "Klara Bošnjak",
  "Matea Grgić",
  "Barbara Perić",
  "Valentina Cindrić",
  "Josipa Milić",
  "Helena Barišić",
  "Doris Filipović",
  "Emanuela Vrdoljak",
  "Lorena Šarić",
  "Nika Crnković",
  "Paula Rukavina",
  "Sara Modrić",
  "Tihana Galić",
  "Zrinka Sever",
  "Ivona Mandić",
  "Ena Škorić",
  "Mihaela Đurđević",
  "Andrea Zorić",
  "Karla Bilić",
  "Vesna Prpić",
  "Snježana Dujmović",
  "Gordana Kuzmanović",
  "Renata Stipić",
  "Danijela Vlašić",
  "Marina Čačić",
  "Ivan Perković",
  "Luka Šestan",
  "Domagoj Rajić",
  "Filip Antunović",
  "Tomislav Lukić",
  "Josip Brkić",
  "Petar Grubišić",
  "Matej Šola",
  "Nikola Delić",
  "Ante Kraljević",
  "Krešimir Šimunović",
  "Borna Jakšić",
  "Roko Vukelić",
  "Vedran Pintarić",
  "Damir Kolar",
  "Stjepan Mikulić",
  "Hrvoje Bagarić",
  "Igor Salopek",
  "Dario Klarić",
  "Bruno Tadić",
] as const;

/** Mobile prefixes a Croatian salon actually sees in its client list. */
const PHONE_PREFIXES = ["091", "092", "095", "097", "098", "099"] as const;

const DESCRIPTIONS = [
  "Redovna klijentica",
  "Prvi dolazak",
  "Traži jači pritisak",
  "Osjetljiva koža, blaži tretman",
  "Dolazi s poklon bonom",
  "Preporuka prijateljice",
  "Nakon treninga, fokus na leđa",
  "Alergija na eterična ulja",
  "Plaćanje karticom",
  "Molila termin uz prozor",
  "Zove dan ranije za potvrdu",
  "Dolazi u paru s prijateljicom",
] as const;

const DIACRITICS: Record<string, string> = {
  č: "c",
  ć: "c",
  đ: "d",
  š: "s",
  ž: "z",
};

/** `Nikolina Pavlović` → `nikolina.pavlovic` for the placeholder mailbox. */
function emailLocalPart(name: string): string {
  return name
    .toLowerCase()
    .replace(/[čćđšž]/g, (character) => DIACRITICS[character] ?? character)
    .replace(/[^a-z]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

type SeededClient = {
  name: string;
  phone: string;
  email: string;
  /** Booked intervals, so nobody sits in two chairs at once. */
  busy: Interval[];
};

function buildClientPool(): SeededClient[] {
  return CLIENT_NAMES.map((name, index) => ({
    name,
    phone: `${PHONE_PREFIXES[index % PHONE_PREFIXES.length]}${String(
      1000000 + index,
    )}`,
    email: `${emailLocalPart(name)}@email.com`,
    busy: [],
  }));
}

// ---------------------------------------------------------------------------
// Deterministic randomness. A fixed seed keeps reruns byte-identical, so the
// dry run and the write that follows it describe the same calendar.
// ---------------------------------------------------------------------------

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: readonly T[], random: () => number): T | null {
  if (!items.length) return null;
  return items[Math.floor(random() * items.length)] ?? items[0] ?? null;
}

/**
 * Prefers whichever candidate the worker has performed least recently. Picking
 * uniformly at random clusters the same service into runs; rotating strictly
 * reads as a machine filled it. Mostly-least-recent with an occasional random
 * jump gives the spread of a real day.
 */
function pickService(
  candidates: BookableService[],
  lastUsed: Map<number, number>,
  random: () => number,
): BookableService | null {
  if (candidates.length <= 1 || random() < 0.25)
    return pick(candidates, random);
  const coldest = Math.min(
    ...candidates.map((entry) => lastUsed.get(entry.serviceId) ?? -1),
  );
  return pick(
    candidates.filter(
      (entry) => (lastUsed.get(entry.serviceId) ?? -1) === coldest,
    ),
    random,
  );
}

// ---------------------------------------------------------------------------
// Working time
// ---------------------------------------------------------------------------

function localInstant(date: string, clock: string, timezone: string): Date {
  return fromZonedTime(`${date}T${clock}:00`, timezone);
}

function clockIntervals(
  date: string,
  timezone: string,
  ranges: { startsAt: string; endsAt: string }[],
): Interval[] {
  return ranges.map((range) => ({
    start: localInstant(date, range.startsAt, timezone),
    end: localInstant(date, range.endsAt, timezone),
  }));
}

function addMinutes(value: Date, minutes: number): Date {
  return new Date(value.getTime() + minutes * 60_000);
}

function minutesBetween(interval: Interval): number {
  return Math.round(
    (interval.end.getTime() - interval.start.getTime()) / 60_000,
  );
}

/**
 * A sequence of service durations that fills `minutes` as tightly as the
 * location's own rules allow, chosen by subset-sum.
 *
 * `separation` is the buffer the booking engine keeps around every appointment
 * (`slotGenerator` pads each one by `max(slotIntervalMinutes, serviceInterval)`
 * on both sides). Packing back to back would produce a month the product itself
 * would refuse to create: `resolveRequestedSlot` runs on every create and every
 * move, so a zero-gap neighbour makes the appointment unmovable in the
 * calendar. Charging `duration + separation` per appointment and giving the
 * last one its buffer back keeps the seeded data inside the same rules staff
 * work under.
 */
function planDurations(
  minutes: number,
  durations: number[],
  separation: number,
  random: () => number,
): { plan: number[]; leftover: number } {
  const unique = [...new Set(durations)]
    .filter((duration) => duration > 0)
    .sort((left, right) => left - right);
  if (!unique.length || minutes <= 0) {
    return { plan: [], leftover: Math.max(0, minutes) };
  }

  // n appointments need sum(durations) + (n-1) * separation <= minutes, which
  // is the same as sum(duration + separation) <= minutes + separation.
  const budget = minutes + separation;
  const costs = unique.map((duration) => duration + separation);
  const reachable = new Array<boolean>(budget + 1).fill(false);
  reachable[0] = true;
  for (let total = 1; total <= budget; total += 1) {
    reachable[total] = costs.some(
      (cost) => cost <= total && reachable[total - cost] === true,
    );
  }

  let target = budget;
  while (target > 0 && !reachable[target]) target -= 1;

  const plan: number[] = [];
  let remaining = target;
  while (remaining > 0) {
    const candidates = unique.filter(
      (duration) =>
        duration + separation <= remaining &&
        reachable[remaining - (duration + separation)] === true,
    );
    const chosen = pick(candidates, random);
    if (chosen === null) break;
    plan.push(chosen);
    remaining -= chosen + separation;
  }

  return { plan, leftover: budget - target };
}

// ---------------------------------------------------------------------------
// Appointment shape
// ---------------------------------------------------------------------------

type BookableService = {
  serviceId: number;
  name: string;
  duration: number;
  price: number;
  /** Buffer the booking engine keeps around this service, in minutes. */
  slotInterval: number;
};

type PlannedAppointment = {
  workerId: number;
  service: BookableService;
  start: Date;
  end: Date;
  client: SeededClient;
  status: AppointmentStatus;
  description: string | null;
  createdAt: Date;
};

type PlannedBooking = {
  bookedWithAnyWorker: boolean;
  appointments: PlannedAppointment[];
};

/**
 * The exceptions a past day accumulates. Everything else stays `CONFIRMED` and
 * reads as "Završeno" the moment its end time passes -- see
 * `lib/scheduling/appointmentStatus`. Nothing here writes `COMPLETED`,
 * `IN_PROGRESS` or `CHECKED_IN`, because the product no longer does either.
 */
const PAST_STATUS_WEIGHTS: [AppointmentStatus, number][] = [
  [AppointmentStatus.CONFIRMED, 0.88],
  [AppointmentStatus.NO_SHOW, 0.95],
  [AppointmentStatus.CANCELLED_CLIENT, 1],
];

/**
 * What a person would actually have decided about this visit.
 *
 * A finished day carries the usual few no-shows and late cancellations. Days
 * still ahead stay overwhelmingly confirmed so the calendar reads as full, with
 * the occasional "Čeka potvrdu" flag for a visit the salon has not settled.
 */
function resolveStoredStatus(
  start: Date,
  end: Date,
  now: Date,
  random: () => number,
): AppointmentStatus {
  if (end <= now) {
    const roll = random();
    const match = PAST_STATUS_WEIGHTS.find(([, ceiling]) => roll < ceiling);
    return match?.[0] ?? AppointmentStatus.CONFIRMED;
  }
  return random() < 0.95
    ? AppointmentStatus.CONFIRMED
    : AppointmentStatus.PENDING;
}

function overlaps(left: Interval, right: Interval): boolean {
  return left.start < right.end && left.end > right.start;
}

/**
 * A regular is far likelier to come back than a first-timer, and nobody is
 * booked with two workers at once.
 */
function chooseClient(
  pool: SeededClient[],
  slot: Interval,
  random: () => number,
): SeededClient | null {
  const regulars = pool.slice(0, Math.max(1, Math.round(pool.length * 0.25)));
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const candidate = pick(random() < 0.45 ? regulars : pool, random);
    if (!candidate) break;
    if (!candidate.busy.some((booked) => overlaps(booked, slot))) {
      return candidate;
    }
  }
  return (
    pool.find((candidate) =>
      candidate.busy.every((booked) => !overlaps(booked, slot)),
    ) ?? null
  );
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const { values } = parseArgs({
  options: {
    business: { type: "string", default: DEFAULT_BUSINESS_SLUG },
    location: { type: "string", default: DEFAULT_LOCATION_SLUG },
    from: { type: "string" },
    to: { type: "string" },
    seed: { type: "string" },
    yes: { type: "boolean", default: false },
    "keep-existing": { type: "boolean", default: false },
    print: { type: "string" },
  },
});

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function requireDate(value: string | undefined, flag: string): string | null {
  if (value === undefined) return null;
  if (!DATE_PATTERN.test(value)) {
    throw new Error(`${flag} must be a YYYY-MM-DD date, got "${value}".`);
  }
  return value;
}

async function main() {
  const random = createRandom(values.seed ? Number(values.seed) : DEFAULT_SEED);
  const write = values.yes;
  const keepExisting = values["keep-existing"];

  const location = await prisma.location.findFirst({
    where: {
      slug: values.location,
      business: { slug: values.business },
      archivedAt: null,
    },
    include: {
      business: { select: { id: true, slug: true, createdAt: true } },
      settings: true,
      openingHours: true,
    },
  });
  if (!location) {
    throw new Error(
      `No location "${values.location}" under business "${values.business}".`,
    );
  }
  const businessId = location.business.id;
  const timezone = location.timezone;
  const now = new Date();

  // The window defaults to "from today until the last day the schedule is
  // planned for", so the script tracks the roster instead of a hard-coded month.
  const shiftHorizon = await prisma.workerShift.aggregate({
    where: { businessId, locationId: location.id },
    _max: { effectiveTo: true },
  });
  const today = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const from = requireDate(values.from, "--from") ?? today;
  const to =
    requireDate(values.to, "--to") ??
    (shiftHorizon._max.effectiveTo
      ? formatScheduleDate(shiftHorizon._max.effectiveTo)
      : addCalendarDays(from, 30));
  if (to < from) throw new Error(`--to (${to}) is before --from (${from}).`);

  const dates = calendarRangeDates(from, to);
  const windowStart = localInstant(from, "00:00", timezone);
  const windowEnd = localInstant(addCalendarDays(to, 1), "00:00", timezone);

  console.log(
    `Business ${location.business.slug} · location ${location.slug} (${timezone})`,
  );
  console.log(`Window ${from} → ${to} (${dates.length} days)`);
  console.log(write ? "Mode: WRITE" : "Mode: dry run (pass --yes to write)");

  // -------------------------------------------------------------------------
  // Roster
  // -------------------------------------------------------------------------

  const workers = await prisma.worker.findMany({
    where: {
      businessId,
      status: "ACTIVE",
      archivedAt: null,
      locationAssignments: {
        some: {
          locationId: location.id,
          startsAt: { lt: windowEnd },
          OR: [{ endsAt: null }, { endsAt: { gt: windowStart } }],
        },
      },
    },
    include: {
      user: { select: { name: true } },
      locationAssignments: {
        where: {
          locationId: location.id,
          startsAt: { lt: windowEnd },
          OR: [{ endsAt: null }, { endsAt: { gt: windowStart } }],
        },
        select: { startsAt: true, endsAt: true },
      },
      services: {
        select: {
          serviceId: true,
          customDuration: true,
          customPrice: true,
          locationSettings: {
            where: { locationId: location.id },
            select: { slotIntervalMinutes: true },
          },
          service: {
            select: {
              name: true,
              duration: true,
              price: true,
              locations: {
                where: { locationId: location.id },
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
      },
    },
    orderBy: { id: "asc" },
  });
  if (!workers.length) {
    throw new Error("No active worker is assigned to this location.");
  }

  const defaultSlotInterval = location.settings?.slotIntervalMinutes ?? 15;
  const maxInterServiceWait =
    location.settings?.maxInterServiceWaitMinutes ?? 0;

  const locationServices = await prisma.locationService.findMany({
    where: { locationId: location.id, enabled: true },
    select: { serviceId: true },
  });
  const bookableServiceIds = locationServices.map((entry) => entry.serviceId);

  // A worker with no service cannot hold an appointment at all, so the seed
  // gives them the location's full menu rather than leaving their days empty.
  const workersMissingServices = workers.filter(
    (worker) =>
      !worker.services.some(
        (entry) => entry.service.locations[0]?.enabled !== false,
      ),
  );
  for (const worker of workersMissingServices) {
    console.log(
      `  ${worker.user.name ?? `Worker ${worker.id}`} offers no service here — assigning all ${bookableServiceIds.length} enabled services.`,
    );
    if (write) {
      await prisma.workerService.createMany({
        data: bookableServiceIds.map((serviceId) => ({
          workerId: worker.id,
          serviceId,
        })),
        skipDuplicates: true,
      });
    }
  }

  const services = await prisma.service.findMany({
    where: { businessId, id: { in: bookableServiceIds } },
    include: {
      locations: {
        where: { locationId: location.id },
        select: {
          durationOverride: true,
          priceOverride: true,
          slotIntervalMinutes: true,
        },
      },
    },
  });

  const menuByWorker = new Map<number, BookableService[]>();
  for (const worker of workers) {
    const owned = workersMissingServices.includes(worker)
      ? services.map((service) => ({
          serviceId: service.id,
          name: service.name,
          duration: service.locations[0]?.durationOverride ?? service.duration,
          price: service.locations[0]?.priceOverride ?? service.price,
          slotInterval:
            service.locations[0]?.slotIntervalMinutes ?? defaultSlotInterval,
        }))
      : worker.services
          .filter((entry) => entry.service.locations[0]?.enabled !== false)
          .map((entry) => ({
            serviceId: entry.serviceId,
            name: entry.service.name,
            duration:
              entry.customDuration ??
              entry.service.locations[0]?.durationOverride ??
              entry.service.duration,
            price:
              entry.customPrice ??
              entry.service.locations[0]?.priceOverride ??
              entry.service.price,
            // Same precedence `slotGenerator.effectiveSlotInterval` uses.
            slotInterval:
              entry.locationSettings[0]?.slotIntervalMinutes ??
              entry.service.locations[0]?.slotIntervalMinutes ??
              defaultSlotInterval,
          }));
    menuByWorker.set(
      worker.id,
      owned.filter(
        (entry) => Number.isInteger(entry.duration) && entry.duration > 0,
      ),
    );
  }

  const workerIds = workers.map((worker) => worker.id);
  const [shiftRules, breaks, exceptions, closures] = await Promise.all([
    prisma.workerShift.findMany({
      where: {
        businessId,
        locationId: location.id,
        workerId: { in: workerIds },
        OR: [
          { effectiveTo: null },
          { effectiveTo: { gte: new Date(`${from}T00:00:00.000Z`) } },
        ],
        AND: [
          {
            OR: [
              { effectiveFrom: null },
              { effectiveFrom: { lte: new Date(`${to}T00:00:00.000Z`) } },
            ],
          },
        ],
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
    }),
    prisma.workerBreak.findMany({
      where: {
        businessId,
        locationId: location.id,
        workerId: { in: workerIds },
      },
      select: {
        workerId: true,
        workerShiftId: true,
        dayOfWeek: true,
        startsAt: true,
        endsAt: true,
      },
    }),
    prisma.workerScheduleException.findMany({
      where: {
        businessId,
        workerId: { in: workerIds },
        OR: [{ locationId: null }, { locationId: location.id }],
        startsAt: { lt: windowEnd },
        endsAt: { gt: windowStart },
      },
      select: { workerId: true, startsAt: true, endsAt: true },
    }),
    prisma.locationClosure.findMany({
      where: {
        locationId: location.id,
        startsAt: { lt: windowEnd },
        endsAt: { gt: windowStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
  ]);

  // -------------------------------------------------------------------------
  // Clear the window
  // -------------------------------------------------------------------------

  const seededWhere = {
    businessId,
    locationId: location.id,
    idempotencyKey: { startsWith: SEED_KEY_PREFIX },
    startTime: { gte: windowStart, lt: windowEnd },
  };
  // `NOT LIKE` never matches a NULL key, so rows created by hand — which carry
  // no key at all — have to be named explicitly or they survive the wipe.
  const foreignWhere = {
    businessId,
    locationId: location.id,
    startTime: { gte: windowStart, lt: windowEnd },
    OR: [
      { idempotencyKey: null },
      { NOT: { idempotencyKey: { startsWith: SEED_KEY_PREFIX } } },
    ],
  };
  const [
    seededAppointments,
    seededBookings,
    foreignAppointments,
    foreignBookings,
  ] = await Promise.all([
    prisma.appointment.count({ where: seededWhere }),
    prisma.booking.count({ where: seededWhere }),
    prisma.appointment.count({ where: foreignWhere }),
    prisma.booking.count({ where: foreignWhere }),
  ]);
  console.log(
    `Existing in window: ${seededAppointments} seeded + ${foreignAppointments} other appointments, ${seededBookings} seeded + ${foreignBookings} other bookings.`,
  );
  console.log(
    keepExisting
      ? "  --keep-existing: packing around the non-seeded ones."
      : `  Removing all ${seededAppointments + foreignAppointments} appointments in the window before refilling.`,
  );

  if (write) {
    // Appointments go before bookings so a booking never disappears out from
    // under a row that is still being counted; the remaining bookings are then
    // empty shells.
    await prisma.appointment.deleteMany({ where: seededWhere });
    await prisma.booking.deleteMany({ where: seededWhere });
    if (!keepExisting) {
      await prisma.appointment.deleteMany({ where: foreignWhere });
      await prisma.booking.deleteMany({ where: foreignWhere });
    }
  }

  const survivingAppointments = keepExisting
    ? await prisma.appointment.findMany({
        where: {
          businessId,
          workerId: { in: workerIds },
          status: {
            in: [
              AppointmentStatus.PENDING,
              AppointmentStatus.CONFIRMED,
              AppointmentStatus.CHECKED_IN,
              AppointmentStatus.IN_PROGRESS,
            ],
          },
          startTime: { lt: windowEnd },
          endTime: { gt: windowStart },
          OR: [
            { idempotencyKey: null },
            { NOT: { idempotencyKey: { startsWith: SEED_KEY_PREFIX } } },
          ],
        },
        select: { workerId: true, startTime: true, endTime: true },
      })
    : [];

  // -------------------------------------------------------------------------
  // Plan
  // -------------------------------------------------------------------------

  const openingByWeekday = new Map(
    location.openingHours.map((entry) => [entry.dayOfWeek, entry]),
  );
  const closureIntervals: Interval[] = closures.map((entry) => ({
    start: entry.startsAt,
    end: entry.endsAt,
  }));
  const clients = buildClientPool();
  const plannedBookings: PlannedBooking[] = [];
  const filledMinutesByWorker = new Map<number, number>();
  const scheduledMinutesByWorker = new Map<number, number>();
  const serviceTally = new Map<string, number>();
  const serviceUseByWorker = new Map<number, Map<number, number>>();
  const gaps: string[] = [];
  let serviceUseStep = 0;
  let closedDays = 0;

  for (const date of dates) {
    const weekday = weekdayForScheduleDate(date);
    const opening = openingByWeekday.get(weekday);
    if (!opening || opening.isClosed) {
      closedDays += 1;
      continue;
    }
    const openingIntervals = clockIntervals(date, timezone, [
      { startsAt: opening.opensAt, endsAt: opening.closesAt },
    ]);
    const dayStart = localInstant(date, "00:00", timezone);
    const dayEnd = localInstant(addCalendarDays(date, 1), "00:00", timezone);

    for (const worker of workers) {
      const menu = menuByWorker.get(worker.id) ?? [];
      if (!menu.length) continue;
      const lastServiceUse =
        serviceUseByWorker.get(worker.id) ?? new Map<number, number>();
      serviceUseByWorker.set(worker.id, lastServiceUse);
      // The engine separates a pair by `max(interval of either)`. Spacing every
      // appointment by the widest interval on the menu satisfies that for any
      // pair the packer happens to put next to each other.
      const separation = Math.max(
        defaultSlotInterval,
        ...menu.map((entry) => entry.slotInterval),
      );

      const activeShifts = effectiveShiftRulesForDate(
        shiftRules.filter((shift) => shift.workerId === worker.id),
        date,
      );
      if (!activeShifts.length) continue;

      const eligibility: Interval[] = worker.locationAssignments
        .map((assignment) => ({
          start:
            assignment.startsAt > dayStart ? assignment.startsAt : dayStart,
          end:
            assignment.endsAt && assignment.endsAt < dayEnd
              ? assignment.endsAt
              : dayEnd,
        }))
        .filter((interval) => interval.end > interval.start);
      if (!eligibility.length) continue;

      const activeShiftIds = new Set(activeShifts.map((shift) => shift.id));
      const inheritsBreaks = activeShifts.some(
        (shift) => shift.breakMode == null || shift.breakMode === "INHERIT",
      );
      const applicableBreaks = breaks.filter(
        (entry) =>
          entry.workerId === worker.id &&
          (entry.workerShiftId === null
            ? inheritsBreaks && entry.dayOfWeek === weekday
            : activeShiftIds.has(entry.workerShiftId)),
      );

      const working = intersectIntervals(
        intersectIntervals(
          openingIntervals,
          clockIntervals(date, timezone, activeShifts),
        ),
        mergeIntervals(eligibility),
      );
      const blocked: Interval[] = [
        ...clockIntervals(date, timezone, applicableBreaks),
        ...closureIntervals,
        ...exceptions
          .filter((entry) => entry.workerId === worker.id)
          .map((entry) => ({ start: entry.startsAt, end: entry.endsAt })),
        ...survivingAppointments
          .filter((entry) => entry.workerId === worker.id)
          .map((entry) => ({ start: entry.startTime, end: entry.endTime })),
      ];
      const free = subtractIntervals(working, blocked);

      scheduledMinutesByWorker.set(
        worker.id,
        (scheduledMinutesByWorker.get(worker.id) ?? 0) +
          free.reduce((total, interval) => total + minutesBetween(interval), 0),
      );

      for (const interval of free) {
        const span = minutesBetween(interval);
        const { plan, leftover } = planDurations(
          span,
          menu.map((entry) => entry.duration),
          separation,
          random,
        );
        if (leftover > 0) {
          gaps.push(
            `${date} ${worker.user.name ?? `Worker ${worker.id}`}: ${leftover} min left over in a ${span} min window (services ${[
              ...new Set(menu.map((entry) => entry.duration)),
            ]
              .sort((left, right) => left - right)
              .join("/")} min, ${separation} min apart)`,
          );
        }

        let cursor = new Date(interval.start);
        let pending: PlannedAppointment[] = [];
        const flush = () => {
          if (!pending.length) return;
          plannedBookings.push({
            bookedWithAnyWorker:
              pending.length > 1 && random() < ANY_WORKER_RATE,
            appointments: pending,
          });
          pending = [];
        };

        for (const duration of plan) {
          const start = new Date(cursor);
          const end = addMinutes(start, duration);
          // `Appointment` is unique on [bookingId, serviceId]. When the open
          // visit already holds every service of this length, closing it is
          // what a salon would do anyway — the next client walks in.
          const sameLength = menu.filter(
            (entry) => entry.duration === duration,
          );
          const taken = new Set(
            pending.map((entry) => entry.service.serviceId),
          );
          if (sameLength.every((entry) => taken.has(entry.serviceId))) flush();
          const service = pickService(
            sameLength.filter(
              (entry) =>
                !pending.some(
                  (held) => held.service.serviceId === entry.serviceId,
                ),
            ),
            lastServiceUse,
            random,
          );
          if (!service) break;
          serviceUseStep += 1;
          lastServiceUse.set(service.serviceId, serviceUseStep);

          // Keep a started booking with its client; otherwise draw a new one.
          const client =
            pending[0]?.client ?? chooseClient(clients, { start, end }, random);
          if (!client) break;
          client.busy.push({ start, end });

          const status =
            pending[0]?.status ?? resolveStoredStatus(start, end, now, random);
          const leadDays = 1 + Math.floor(random() * 21);
          const createdAt = new Date(
            Math.min(
              now.getTime(),
              Math.max(
                location.business.createdAt.getTime(),
                start.getTime() - leadDays * DAY_MS,
              ),
            ),
          );

          pending.push({
            workerId: worker.id,
            service,
            start,
            end,
            client,
            status,
            description:
              random() < DESCRIPTION_RATE ? pick(DESCRIPTIONS, random) : null,
            createdAt,
          });
          serviceTally.set(
            service.name,
            (serviceTally.get(service.name) ?? 0) + 1,
          );
          filledMinutesByWorker.set(
            worker.id,
            (filledMinutesByWorker.get(worker.id) ?? 0) + duration,
          );
          // A multi-service booking is two adjacent visits by one client; a
          // third service in one sitting is rare enough to leave out.
          const canExtend =
            pending.length === 1 &&
            random() < BOOKING_GROUP_RATE &&
            plan.length > 1;
          // Segments of one booking are resolved together and never padded
          // against each other, but the client is not made to wait longer than
          // "Najdulje čekanje između usluga" between them. Between two separate
          // clients the engine's buffer applies instead.
          cursor = addMinutes(
            end,
            canExtend ? Math.min(separation, maxInterServiceWait) : separation,
          );
          if (!canExtend) flush();
        }
        flush();
      }
    }
  }

  // -------------------------------------------------------------------------
  // Report
  // -------------------------------------------------------------------------

  const plannedAppointments = plannedBookings.flatMap(
    (booking) => booking.appointments,
  );
  const groupedBookings = plannedBookings.filter(
    (booking) => booking.appointments.length > 1,
  );
  console.log(
    `\nPlanned ${plannedAppointments.length} appointments (${groupedBookings.length} of them grouped into multi-service bookings) over ${dates.length - closedDays} open days.`,
  );
  for (const worker of workers) {
    const scheduled = scheduledMinutesByWorker.get(worker.id) ?? 0;
    const filled = filledMinutesByWorker.get(worker.id) ?? 0;
    const share = scheduled ? Math.round((filled / scheduled) * 100) : 0;
    console.log(
      `  ${(worker.user.name ?? `Worker ${worker.id}`).padEnd(14)} ${String(filled).padStart(5)} / ${String(scheduled).padStart(5)} min booked (${share}%), menu: ${(menuByWorker.get(worker.id) ?? []).length} services`,
    );
  }
  console.log("  Service mix:");
  for (const [name, count] of [...serviceTally].sort(
    (left, right) => right[1] - left[1],
  )) {
    console.log(`    ${String(count).padStart(4)} × ${name}`);
  }
  if (gaps.length) {
    console.log(
      `  ${gaps.length} interval(s) end with time no service fits into:`,
    );
    for (const gap of gaps.slice(0, 20)) console.log(`    ${gap}`);
    if (gaps.length > 20) console.log(`    … and ${gaps.length - 20} more`);
  }

  const printDate = requireDate(values.print, "--print");
  if (printDate) {
    console.log(`\n${printDate}:`);
    const workerName = new Map(
      workers.map((worker) => [
        worker.id,
        worker.user.name ?? `Worker ${worker.id}`,
      ]),
    );
    for (const [index, booking] of plannedBookings.entries()) {
      const day = booking.appointments.filter(
        (appointment) =>
          formatInTimeZone(appointment.start, timezone, "yyyy-MM-dd") ===
          printDate,
      );
      for (const appointment of day) {
        console.log(
          `  ${workerName.get(appointment.workerId)?.padEnd(12)} ${formatInTimeZone(appointment.start, timezone, "HH:mm")}–${formatInTimeZone(appointment.end, timezone, "HH:mm")} ${appointment.service.name.padEnd(30)} ${appointment.client.name.padEnd(22)} ${appointment.status}${booking.appointments.length > 1 ? ` [booking #${index}]` : ""}`,
        );
      }
    }
  }

  if (!write) {
    console.log("\nDry run — nothing written. Rerun with --yes.");
    return;
  }

  // -------------------------------------------------------------------------
  // Write
  // -------------------------------------------------------------------------

  const clientIdByEmail = new Map<string, string>();
  for (const client of clients) {
    if (!plannedAppointments.some((entry) => entry.client === client)) continue;
    const record = await upsertClientFromContact({
      database: prisma,
      businessId,
      name: client.name,
      phone: client.phone,
      email: client.email,
    });
    if (record) clientIdByEmail.set(client.email, record.id);
  }
  console.log(`\nUpserted ${clientIdByEmail.size} client profiles.`);

  let created = 0;
  let sequence = 0;
  let nextProgressLog = 100;
  for (const booking of plannedBookings) {
    const first = booking.appointments[0];
    if (!first) continue;
    const last = booking.appointments[booking.appointments.length - 1] ?? first;
    const clientId = clientIdByEmail.get(first.client.email) ?? null;
    const key = `${SEED_KEY_PREFIX}${(sequence += 1)}`;
    const rows = booking.appointments.map((appointment, index) => ({
      startTime: appointment.start,
      endTime: appointment.end,
      dateCreated: appointment.createdAt,
      name: appointment.client.name,
      phone: appointment.client.phone,
      email: appointment.client.email,
      description: appointment.description,
      workerId: appointment.workerId,
      serviceId: appointment.service.serviceId,
      price: appointment.service.price,
      status: appointment.status,
      clientId,
      bookedWithAnyWorker: booking.bookedWithAnyWorker,
      // Placeholder inboxes must never receive a reminder sweep.
      reminderSentAt: appointment.createdAt,
      idempotencyKey: `${key}#${index}`,
    }));

    const solo = rows.length === 1 ? rows[0] : undefined;
    if (solo) {
      await prisma.appointment.create({
        data: { ...solo, businessId, locationId: location.id },
        select: { id: true },
      });
    } else {
      await prisma.booking.create({
        data: {
          businessId,
          locationId: location.id,
          clientId,
          name: first.client.name,
          phone: first.client.phone,
          email: first.client.email,
          description: first.description,
          startTime: first.start,
          endTime: last.end,
          totalPrice: booking.appointments.reduce(
            (total, appointment) => total + appointment.service.price,
            0,
          ),
          status: first.status,
          bookedWithAnyWorker: booking.bookedWithAnyWorker,
          createdAt: first.createdAt,
          reminderSentAt: first.createdAt,
          idempotencyKey: key,
          appointments: {
            create: rows.map((row, index) => ({
              ...row,
              bookingSequence: index,
            })),
          },
        },
        select: { id: true },
      });
    }
    created += rows.length;
    if (created >= nextProgressLog) {
      console.log(`  … ${created}/${plannedAppointments.length}`);
      nextProgressLog += 100;
    }
  }

  console.log(
    `\nWrote ${created} appointments in ${sequence} bookings/visits.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
