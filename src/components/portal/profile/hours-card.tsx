"use client";

import { cn } from "~/lib/utils";
import {
  PORTAL_WEEKDAYS,
  PORTAL_WEEK_ORDER,
  upcomingClosures,
  zonedClock,
} from "~/lib/portal/hours";
import type { PortalClosure, PortalOpeningHour } from "~/lib/portal/types";
import { OpenStatus } from "../open-status";
import { useNow } from "../use-now";

function formatClosure(closure: PortalClosure, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("hr-HR", {
    timeZone,
    day: "numeric",
    month: "numeric",
  });
  const start = new Date(closure.startsAt);
  // `endsAt` is exclusive: a closure ending at midnight covers the day before.
  const end = new Date(new Date(closure.endsAt).getTime() - 60_000);
  const from = fmt.format(start);
  const to = fmt.format(end);
  return from === to ? from : `${from} – ${to}`;
}

export function HoursCard({
  hours,
  closures,
  timezone,
}: {
  hours: PortalOpeningHour[];
  closures: PortalClosure[];
  timezone: string;
}) {
  const now = useNow();
  const byDay = new Map(hours.map((hour) => [hour.dayOfWeek, hour]));
  const today = now ? zonedClock(now, timezone).weekday : null;
  const upcoming = now ? upcomingClosures(closures, now) : closures;

  return (
    <section
      aria-labelledby="radno-vrijeme-naslov"
      className="rounded-[1.75rem] bg-[#fffdf8] p-5 shadow-portal ring-1 ring-sloth-ink/5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          id="radno-vrijeme-naslov"
          className="text-lg font-semibold tracking-[-0.03em] text-sloth-ink"
        >
          Radno vrijeme
        </h2>
        <OpenStatus hours={hours} timezone={timezone} closures={closures} />
      </div>

      {hours.length === 0 ? (
        <p className="mt-3 text-sm text-sloth-ink/60">Radno vrijeme nije objavljeno</p>
      ) : (
        <dl className="mt-4 space-y-0.5 text-sm">
          {PORTAL_WEEK_ORDER.map((day) => {
            const hour = byDay.get(day);
            const closed =
              !hour || hour.isClosed || hour.opensAt === hour.closesAt;
            const isToday = today === day;
            return (
              <div
                key={day}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2",
                  isToday && "bg-sloth-ink font-semibold text-sloth-cream",
                )}
              >
                <dt className={cn(!isToday && "text-sloth-ink/70")}>
                  {PORTAL_WEEKDAYS[day]}
                </dt>
                <dd
                  className={cn(
                    "tabular-nums",
                    closed && !isToday && "text-sloth-ink/40",
                  )}
                >
                  {closed ? "Zatvoreno" : `${hour.opensAt} – ${hour.closesAt}`}
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      {upcoming.length > 0 && (
        <div className="mt-4 border-t border-sloth-ink/[0.07] pt-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45">
            Nadolazeća zatvaranja
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {upcoming.map((closure) => (
              <li
                key={closure.startsAt}
                className="flex flex-wrap items-baseline justify-between gap-x-3 text-sloth-ink/70"
              >
                <span className="font-medium text-sloth-ink">
                  {formatClosure(closure, timezone)}
                </span>
                {closure.reason && <span className="text-xs">{closure.reason}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
