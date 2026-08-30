import * as React from "react";
// `react-dom/server.browser` exposes the same synchronous renderer as
// `react-dom/server` but is not blocked by the Next.js app-router import check.
import { renderToStaticMarkup } from "react-dom/server.browser";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  type EmailTemplateSettings,
  type EmailTemplateType,
} from "../lib/email/design.ts";
import { createEmailFormatter } from "./format.ts";
import {
  bookingCalendarUrl,
  bookingDetailEntries,
  waitlistDetailEntries,
} from "./shared.tsx";
import { resolveEmailTheme, type EmailTheme, type EmailTone } from "./theme.ts";
import type { BookingEmailData } from "./types.ts";
import {
  BookingConfirmedEmail,
  bookingConfirmedSubject,
} from "./templates/booking-confirmed.tsx";
import {
  BookingChangedEmail,
  bookingChangedSubject,
} from "./templates/booking-changed.tsx";
import {
  BookingCancelledEmail,
  bookingCancelledSubject,
} from "./templates/booking-cancelled.tsx";
import {
  BookingReminderEmail,
  bookingReminderSubject,
} from "./templates/booking-reminder.tsx";
import {
  WaitlistJoinedEmail,
  waitlistJoinedSubject,
} from "./templates/waitlist-joined.tsx";
import {
  WaitlistOfferEmail,
  waitlistOfferSubject,
} from "./templates/waitlist-offer.tsx";
import {
  WaitlistClosedEmail,
  waitlistClosedSubject,
} from "./templates/waitlist-closed.tsx";

type TemplateDefinition = {
  tone: EmailTone;
  subject: (data: BookingEmailData) => string;
  Component: (props: {
    theme: EmailTheme;
    data: BookingEmailData;
  }) => React.JSX.Element;
};

const TEMPLATES: Record<EmailTemplateType, TemplateDefinition> = {
  BOOKING_CONFIRMED: {
    tone: "POSITIVE",
    subject: bookingConfirmedSubject,
    Component: BookingConfirmedEmail,
  },
  BOOKING_CHANGED: {
    tone: "INFO",
    subject: bookingChangedSubject,
    Component: BookingChangedEmail,
  },
  BOOKING_CANCELLED: {
    tone: "NEUTRAL",
    subject: bookingCancelledSubject,
    Component: BookingCancelledEmail,
  },
  BOOKING_REMINDER: {
    tone: "ATTENTION",
    subject: bookingReminderSubject,
    Component: BookingReminderEmail,
  },
  WAITLIST_JOINED: {
    tone: "INFO",
    subject: waitlistJoinedSubject,
    Component: WaitlistJoinedEmail,
  },
  WAITLIST_OFFER: {
    tone: "POSITIVE",
    subject: waitlistOfferSubject,
    Component: WaitlistOfferEmail,
  },
  WAITLIST_CLOSED: {
    tone: "NEUTRAL",
    subject: waitlistClosedSubject,
    Component: WaitlistClosedEmail,
  },
};

export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};

export function renderBookingEmail(
  type: EmailTemplateType,
  data: BookingEmailData,
  settings: EmailTemplateSettings = DEFAULT_EMAIL_TEMPLATE_SETTINGS,
): RenderedEmail {
  const template = TEMPLATES[type];
  const options =
    settings.templates[type] ?? DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates[type];
  const theme = resolveEmailTheme(settings.design, options, template.tone);
  const { Component } = template;

  return {
    subject: template.subject(data),
    html: `<!DOCTYPE html>${renderToStaticMarkup(
      <Component theme={theme} data={data} />,
    )}`,
    text: renderBookingEmailText(type, data, theme.includeCalendarLink),
  };
}

const TEXT_INTRO: Record<EmailTemplateType, string> = {
  BOOKING_CONFIRMED: "Vaš termin je potvrđen.",
  BOOKING_CHANGED: "Vaš termin je promijenjen.",
  BOOKING_CANCELLED: "Vaš termin je otkazan.",
  BOOKING_REMINDER: "Podsjetnik na vaš nadolazeći termin.",
  WAITLIST_JOINED: "Na listi ste čekanja.",
  WAITLIST_OFFER: "Oslobodio se termin koji odgovara vašem zahtjevu.",
  WAITLIST_CLOSED: "Vaša prijava na listu čekanja više nije aktivna.",
};

/** Plain-text alternative built from the same data, not scraped from the HTML. */
export function renderBookingEmailText(
  type: EmailTemplateType,
  data: BookingEmailData,
  includeCalendarLink: boolean,
): string {
  const formatter = createEmailFormatter(data);
  const { booking, business, location } = data;
  const lines: string[] = [
    `${business.name} — ${TEXT_INTRO[type]}`,
    "",
    `Poštovani/a ${booking.customerName},`,
    "",
  ];

  if (type === "WAITLIST_JOINED" || type === "WAITLIST_CLOSED") {
    return renderWaitlistRequestText(type, data, lines, formatter);
  }
  if (type === "WAITLIST_OFFER" && data.waitlist?.respondBy) {
    lines.push(
      data.waitlist.exclusive
        ? `Termin čuvamo za vas do ${formatter.dateTime(data.waitlist.respondBy)}.`
        : `Potvrdite do ${formatter.dateTime(data.waitlist.respondBy)} — termin dobiva tko prvi potvrdi.`,
      "",
    );
  }
  if (type === "BOOKING_CHANGED" && data.previous) {
    lines.push(
      `Prijašnji termin: ${formatter.dateTime(data.previous.startTime)}`,
      "",
    );
  }
  if (type === "BOOKING_CANCELLED" && data.cancellationReason) {
    lines.push(`Razlog: ${data.cancellationReason}`, "");
  }

  for (const entry of bookingDetailEntries(data, formatter, {
    includePrice: type !== "BOOKING_CANCELLED",
  })) {
    lines.push(`${entry.label}: ${entry.value}${entry.hint ? ` (${entry.hint})` : ""}`);
  }

  if (booking.segments.length > 1) {
    lines.push("", "Raspored usluga:");
    for (const segment of booking.segments) {
      lines.push(
        `- ${formatter.time(segment.startTime)} ${segment.serviceName} · ${segment.workerName}`,
      );
    }
  }

  if (type === "WAITLIST_OFFER" && data.waitlist?.actionUrl) {
    lines.push("", `Potvrdi termin: ${data.waitlist.actionUrl}`);
    if (data.waitlist.declineUrl) {
      lines.push(`Ne trebam ovaj termin: ${data.waitlist.declineUrl}`);
    }
  }
  if (
    includeCalendarLink &&
    type !== "BOOKING_CANCELLED" &&
    type !== "WAITLIST_OFFER"
  ) {
    lines.push("", `Dodaj u kalendar: ${bookingCalendarUrl(data, formatter)}`);
  }
  if (data.manageUrl && type !== "BOOKING_CANCELLED") {
    lines.push("", `Rezervacija: ${data.manageUrl}`);
  }
  if (data.rebookUrl && type === "BOOKING_CANCELLED") {
    lines.push("", `Nova rezervacija: ${data.rebookUrl}`);
  }

  lines.push(
    "",
    [business.name, location.name].filter(Boolean).join(" · "),
    [location.address, business.contactPhone, business.contactEmail]
      .filter(Boolean)
      .join(" · "),
  );

  return lines.filter((line, index, all) => line !== "" || all[index - 1] !== "").join("\n");
}

/**
 * The two templates that describe a standing request rather than a booked
 * visit: there is no itinerary, no price and no calendar entry to offer.
 */
function renderWaitlistRequestText(
  type: EmailTemplateType,
  data: BookingEmailData,
  lines: string[],
  formatter: ReturnType<typeof createEmailFormatter>,
): string {
  if (type === "WAITLIST_CLOSED" && data.waitlist?.closedReason) {
    lines.push(`Razlog: ${data.waitlist.closedReason}`, "");
  }
  for (const entry of waitlistDetailEntries(data, formatter)) {
    lines.push(
      `${entry.label}: ${entry.value}${entry.hint ? ` (${entry.hint})` : ""}`,
    );
  }
  if (type === "WAITLIST_JOINED" && data.waitlist?.actionUrl) {
    lines.push("", `Pregledaj ili otkaži prijavu: ${data.waitlist.actionUrl}`);
  }
  if (type === "WAITLIST_CLOSED" && data.rebookUrl) {
    lines.push("", `Slobodni termini: ${data.rebookUrl}`);
  }
  lines.push(
    "",
    [data.business.name, data.location.name].filter(Boolean).join(" · "),
    [data.location.address, data.business.contactPhone, data.business.contactEmail]
      .filter(Boolean)
      .join(" · "),
  );
  return lines
    .filter((line, index, all) => line !== "" || all[index - 1] !== "")
    .join("\n");
}
