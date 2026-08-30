import * as React from "react";
import { googleCalendarUrl } from "../lib/calendar/google.ts";
import { DetailList, Itinerary, type DetailEntry } from "./components/content.tsx";
import type { EmailFormatter } from "./format.ts";
import type { EmailTheme } from "./theme.ts";
import type { BookingEmailData } from "./types.ts";

/** Single "Add to Google Calendar" event for the whole visit. */
export function bookingCalendarUrl(
  data: BookingEmailData,
  formatter: EmailFormatter,
) {
  const { booking, business, location } = data;
  return googleCalendarUrl({
    title: `${booking.segments.map((segment) => segment.serviceName).join(" + ")} — ${business.name}`,
    startTime: booking.startTime,
    endTime: booking.endTime,
    details: booking.segments
      .map(
        (segment) =>
          `${segment.serviceName}: ${segment.workerName} (${formatter.time(segment.startTime)})`,
      )
      .join("\n"),
    location: location.address ?? null,
  });
}

export function bookingDetailEntries(
  data: BookingEmailData,
  formatter: EmailFormatter,
  { includePrice = true }: { includePrice?: boolean } = {},
): DetailEntry[] {
  const { booking, location } = data;
  const workers = [
    ...new Set(booking.segments.map((segment) => segment.workerName)),
  ];
  const totalPrice = includePrice ? formatter.price(booking.totalPrice) : null;

  return [
    { label: "Datum", value: formatter.date(booking.startTime) },
    {
      label: "Vrijeme",
      value: formatter.range(booking.startTime, booking.endTime),
      hint: formatter.duration(booking.startTime, booking.endTime),
    },
    ...(booking.segments.length === 1
      ? [
          {
            label: "Usluga",
            value: booking.segments[0]?.serviceName ?? "",
          },
        ]
      : []),
    {
      label: workers.length > 1 ? "Djelatnici" : "Djelatnik",
      value: workers.join(", "),
    },
    {
      label: "Lokacija",
      value: location.name,
      hint: location.address ?? null,
    },
    ...(totalPrice
      ? [{ label: "Ukupno", value: totalPrice, strong: true }]
      : []),
    ...(booking.reference
      ? [{ label: "Broj rezervacije", value: booking.reference }]
      : []),
  ];
}

/**
 * Multi-service bookings get a time-ordered itinerary; single-service bookings
 * are fully described by the detail list, so the itinerary is skipped.
 */
export function BookingSummary({
  theme,
  data,
  formatter,
  includePrice = true,
}: {
  theme: EmailTheme;
  data: BookingEmailData;
  formatter: EmailFormatter;
  includePrice?: boolean;
}) {
  const { booking } = data;
  if (booking.segments.length > 1) {
    return (
      <Itinerary
        theme={theme}
        items={booking.segments.map((segment) => ({
          serviceName: segment.serviceName,
          workerName: segment.workerName,
          time: formatter.time(segment.startTime),
          duration: formatter.duration(segment.startTime, segment.endTime),
          price: includePrice ? formatter.price(segment.price) : null,
        }))}
      />
    );
  }
  return (
    <DetailList
      theme={theme}
      entries={bookingDetailEntries(data, formatter, { includePrice })}
    />
  );
}

/** Large date/time statement used at the top of the confirmation and reminder. */
export function DateHero({
  theme,
  primary,
  secondary,
}: {
  theme: EmailTheme;
  primary: string;
  secondary: string;
}) {
  const { design } = theme;
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{
        width: "100%",
        backgroundColor: theme.softAccent,
        borderRadius: `${theme.innerRadius}px`,
      }}
    >
      <tbody>
        <tr>
          <td
            align={theme.preset.align === "center" ? "center" : "left"}
            style={{ padding: "18px 20px" }}
          >
            <span
              style={{
                display: "block",
                fontFamily: theme.fontStack,
                fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                fontWeight: 600,
                letterSpacing: "0.8px",
                textTransform: "uppercase",
                color: theme.accent,
              }}
            >
              {secondary}
            </span>
            <span
              style={{
                display: "block",
                marginTop: "6px",
                fontFamily: theme.fontStack,
                fontSize: `${Math.round(design.headingFontSize * 0.72)}px`,
                fontWeight: 700,
                letterSpacing: "-0.3px",
                lineHeight: 1.25,
                color: design.headingColor,
              }}
            >
              {primary}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

const WEEKDAY_NAMES = [
  "nedjelja",
  "ponedjeljak",
  "utorak",
  "srijeda",
  "četvrtak",
  "petak",
  "subota",
] as const;

/** "Termin počinje između" bounds, phrased the way the request was made. */
export function waitlistTimeLabel(window: {
  earliestTime?: string | null;
  latestTime?: string | null;
}) {
  const { earliestTime, latestTime } = window;
  if (earliestTime && latestTime) return `${earliestTime} – ${latestTime}`;
  if (earliestTime) return `od ${earliestTime}`;
  if (latestTime) return `do ${latestTime}`;
  return "bilo kada tijekom radnog vremena";
}

/** The request itself, for the templates that have no concrete slot to show. */
export function waitlistDetailEntries(
  data: BookingEmailData,
  formatter: EmailFormatter,
): DetailEntry[] {
  const waitlist = data.waitlist;
  if (!waitlist) return [];
  const { window } = waitlist;
  const sameDay = window.earliestDate === window.latestDate;

  return [
    {
      label: waitlist.serviceNames.length > 1 ? "Usluge" : "Usluga",
      value: waitlist.serviceNames.join(" + "),
    },
    {
      label: "Djelatnik",
      value: waitlist.workerName ?? "Bilo tko slobodan",
    },
    {
      label: sameDay ? "Datum" : "Razdoblje",
      value: sameDay
        ? formatter.date(window.earliestDate)
        : `${formatter.shortDate(window.earliestDate)} – ${formatter.shortDate(window.latestDate)}`,
    },
    ...(window.daysOfWeek.length
      ? [
          {
            label: "Samo danima",
            value: [...window.daysOfWeek]
              .sort()
              .map((day) => WEEKDAY_NAMES[day] ?? "")
              .filter(Boolean)
              .join(", "),
          },
        ]
      : []),
    { label: "Vrijeme", value: waitlistTimeLabel(window) },
    { label: "Lokacija", value: data.location.name, hint: data.location.address ?? null },
  ];
}

/** Detail list describing what the client asked to be waited for. */
export function WaitlistRequestSummary({
  theme,
  data,
  formatter,
}: {
  theme: EmailTheme;
  data: BookingEmailData;
  formatter: EmailFormatter;
}) {
  return (
    <DetailList theme={theme} entries={waitlistDetailEntries(data, formatter)} />
  );
}
