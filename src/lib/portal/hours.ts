import type { PortalClosure, PortalOpeningHour } from "./types.ts";

export const PORTAL_WEEKDAYS = [
  "Nedjelja",
  "Ponedjeljak",
  "Utorak",
  "Srijeda",
  "Četvrtak",
  "Petak",
  "Subota",
] as const;

const SHORT_WEEKDAYS = ["ned", "pon", "uto", "sri", "čet", "pet", "sub"];

/** Monday-first, the way a Croatian week is read. */
export const PORTAL_WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export type PortalOpenStatus = {
  open: boolean;
  /** "Otvoreno do 21:00", "Otvara u 08:00", "Otvara pon u 09:00"… */
  label: string;
  /** Closing within the hour. */
  closingSoon: boolean;
};

function minutesOf(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

/** The wall clock at the business, not at the visitor. */
export function zonedClock(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    get("weekday") ?? "",
  );
  return {
    weekday: weekday < 0 ? now.getUTCDay() : weekday,
    minutes: Number(get("hour") ?? 0) * 60 + Number(get("minute") ?? 0),
  };
}

function isWorkingDay(hour: PortalOpeningHour | undefined) {
  return Boolean(
    hour && !hour.isClosed && minutesOf(hour.closesAt) !== minutesOf(hour.opensAt),
  );
}

export function activeClosure(closures: PortalClosure[], now: Date) {
  const time = now.getTime();
  return (
    closures.find(
      (closure) =>
        new Date(closure.startsAt).getTime() <= time &&
        new Date(closure.endsAt).getTime() > time,
    ) ?? null
  );
}

/**
 * Whether the doors are open right now, and what to say about it.
 *
 * Hours past midnight (a 20:00–02:00 bar-style day) belong to the day they
 * open on. A closure overrides the weekly schedule while it lasts.
 */
export function portalOpenStatus(
  hours: PortalOpeningHour[],
  timeZone: string,
  now: Date,
  closures: PortalClosure[] = [],
): PortalOpenStatus {
  const byDay = new Map(hours.map((hour) => [hour.dayOfWeek, hour]));
  const { weekday, minutes } = zonedClock(now, timeZone);

  if (!activeClosure(closures, now)) {
    const today = byDay.get(weekday);
    const yesterday = byDay.get((weekday + 6) % 7);

    if (yesterday && isWorkingDay(yesterday)) {
      const opens = minutesOf(yesterday.opensAt);
      const closes = minutesOf(yesterday.closesAt);
      if (closes < opens && minutes < closes) {
        return {
          open: true,
          label: `Otvoreno do ${yesterday.closesAt}`,
          closingSoon: closes - minutes <= 60,
        };
      }
    }

    if (today && isWorkingDay(today)) {
      const opens = minutesOf(today.opensAt);
      const rawCloses = minutesOf(today.closesAt);
      const closes = rawCloses < opens ? rawCloses + 24 * 60 : rawCloses;
      if (minutes >= opens && minutes < closes) {
        return {
          open: true,
          label: `Otvoreno do ${today.closesAt}`,
          closingSoon: closes - minutes <= 60,
        };
      }
      if (minutes < opens) {
        return {
          open: false,
          label: `Otvara u ${today.opensAt}`,
          closingSoon: false,
        };
      }
    }
  }

  for (let offset = 1; offset <= 7; offset += 1) {
    const day = (weekday + offset) % 7;
    const hour = byDay.get(day);
    if (!isWorkingDay(hour)) continue;
    const when = offset === 1 ? "sutra" : SHORT_WEEKDAYS[day];
    return {
      open: false,
      label: `Otvara ${when} u ${hour!.opensAt}`,
      closingSoon: false,
    };
  }

  return { open: false, label: "Trenutno zatvoreno", closingSoon: false };
}

/** Closures that have not ended yet, soonest first. */
export function upcomingClosures(closures: PortalClosure[], now: Date) {
  return closures
    .filter((closure) => new Date(closure.endsAt).getTime() > now.getTime())
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
}
