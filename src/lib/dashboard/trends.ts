import { formatInTimeZone } from "date-fns-tz";
import { addCalendarDays } from "../scheduling/calendarRange.ts";
import {
  appointmentsLabel,
  dayMonthLabel,
  dayTitleLabel,
  moneyLabel,
  shortWeekdayLabel,
} from "./labels.ts";
import type { OverviewLoadDay, OverviewTrendPoint } from "./types.ts";

/**
 * The overview's two time series, derived once and handed to the cards ready
 * to draw.
 *
 * Both answer a question the day itself cannot: is today busier or quieter
 * than the days behind it, and where is the free capacity in the days ahead.
 * Kept apart from the loader and from the charts so the arithmetic can be
 * tested without a database or a browser -- and so the wording of a tooltip is
 * decided once, next to the rest of the Croatian labels.
 */

/** From here up a day is effectively sold out, and the chart says so in colour. */
export const NEARLY_FULL_OCCUPANCY = 90;

/** A multi-service booking is several rows but still one arrival. */
export function visitKey(segment: { id: string; bookingId: string | null }) {
  return segment.bookingId ?? `legacy:${segment.id}`;
}

export type TrendSegment = {
  id: string;
  bookingId: string | null;
  startTime: Date;
  endTime: Date;
  price?: number | null;
};

type DayBucket = {
  visits: Set<string>;
  bookedMinutes: number;
  revenue: number;
};

function bucketByDate(segments: TrendSegment[], timezone: string) {
  const buckets = new Map<string, DayBucket>();

  for (const segment of segments) {
    const date = formatInTimeZone(segment.startTime, timezone, "yyyy-MM-dd");
    const bucket = buckets.get(date) ?? {
      visits: new Set<string>(),
      bookedMinutes: 0,
      revenue: 0,
    };
    bucket.visits.add(visitKey(segment));
    bucket.bookedMinutes +=
      (segment.endTime.getTime() - segment.startTime.getTime()) / 60_000;
    bucket.revenue += segment.price ?? 0;
    buckets.set(date, bucket);
  }

  return buckets;
}

/** Noon, so a weekday label never slips a day across a DST boundary. */
function midday(date: string) {
  return new Date(`${date}T12:00:00.000Z`);
}

/**
 * Booked against bookable, clamped the way the headline KPI clamps it: a
 * double-booked day reads as full rather than as 118%, and the tooltip's raw
 * hours are what tells the reader it was overbooked.
 */
export function occupancyPercentage(
  bookedMinutes: number,
  availableMinutes: number,
): number | null {
  if (availableMinutes <= 0) return null;
  return Math.min(100, Math.round((bookedMinutes / availableMinutes) * 100));
}

/**
 * One percentage for a stretch of days: the whole period's booked time over
 * its whole capacity, not the mean of the daily percentages. Averaging the
 * percentages would let a Tuesday with one worker on the floor weigh as much
 * as a full Saturday.
 */
export function averageOccupancy(
  days: { bookedMinutes: number; availableMinutes: number }[],
) {
  const booked = days.reduce((total, day) => total + day.bookedMinutes, 0);
  const available = days.reduce(
    (total, day) => total + day.availableMinutes,
    0,
  );
  return occupancyPercentage(booked, available);
}

/**
 * The occupancy of a stretch of past days, the baseline today is read against.
 *
 * The roster is reconstructed from the shifts that are on file now, so a shift
 * that has since been deleted is missing from it. Good enough for "busier or
 * quieter than usual", which is all the tile claims.
 */
export function occupancyOverDates({
  dates,
  timezone,
  segments,
  capacityByDate,
}: {
  dates: string[];
  timezone: string;
  segments: TrendSegment[];
  capacityByDate: Map<string, number>;
}) {
  const buckets = bucketByDate(segments, timezone);
  return averageOccupancy(
    dates.map((date) => ({
      bookedMinutes: buckets.get(date)?.bookedMinutes ?? 0,
      availableMinutes: capacityByDate.get(date) ?? 0,
    })),
  );
}

/** Null when there is nothing to compare against, so no badge claims "+100%". */
export function percentChange(current: number, previous: number) {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function buildLoadDays({
  todayDate,
  days,
  timezone,
  segments,
  capacityByDate,
}: {
  todayDate: string;
  days: number;
  timezone: string;
  segments: TrendSegment[];
  /** Null when the roster is unknown: no schedule permission, or all locations at once. */
  capacityByDate: Map<string, number> | null;
}): OverviewLoadDay[] {
  const buckets = bucketByDate(segments, timezone);

  return Array.from({ length: days }, (_, index) => {
    const date = addCalendarDays(todayDate, index);
    const noon = midday(date);
    const bucket = buckets.get(date);
    const availableMinutes = capacityByDate?.get(date) ?? 0;
    const bookedMinutes = bucket?.bookedMinutes ?? 0;

    return {
      date,
      weekday: shortWeekdayLabel(noon, "UTC"),
      dayNumber: `${noon.getUTCDate()}.`,
      dayLabel: dayMonthLabel(noon, "UTC"),
      titleLabel: dayTitleLabel(noon, "UTC"),
      visits: bucket?.visits.size ?? 0,
      bookedMinutes,
      availableMinutes,
      occupancy: capacityByDate
        ? occupancyPercentage(bookedMinutes, availableMinutes)
        : null,
      isClosed: capacityByDate !== null && availableMinutes <= 0,
      isToday: index === 0,
    } satisfies OverviewLoadDay;
  });
}

/**
 * The last `days` days ending today, so the final point of a sparkline is the
 * number printed above it.
 */
export function buildTrendPoints({
  todayDate,
  days,
  timezone,
  currency,
  segments,
}: {
  todayDate: string;
  days: number;
  timezone: string;
  currency: string;
  segments: TrendSegment[];
}): OverviewTrendPoint[] {
  const buckets = bucketByDate(segments, timezone);

  return Array.from({ length: days }, (_, index) => {
    const date = addCalendarDays(todayDate, index - (days - 1));
    const noon = midday(date);
    const bucket = buckets.get(date);
    const visits = bucket?.visits.size ?? 0;
    const revenue = bucket?.revenue ?? 0;
    const day = `${shortWeekdayLabel(noon, "UTC")} ${dayMonthLabel(noon, "UTC")}`;

    return {
      date,
      visits,
      revenue,
      visitsCaption: `${day} · ${appointmentsLabel(visits)}`,
      revenueCaption: `${day} · ${moneyLabel(revenue, currency)}`,
    };
  });
}
