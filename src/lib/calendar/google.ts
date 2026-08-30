/**
 * Shared "Add to Google Calendar" link builder.
 *
 * Used by the public booking confirmation page and by the transactional e-mail
 * templates so both produce an identical event.
 */

export type CalendarEvent = {
  title: string;
  startTime: string | Date;
  endTime: string | Date;
  details?: string | null;
  location?: string | null;
};

function googleDate(value: string | Date) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(".000", "");
}

export function googleCalendarUrl(event: CalendarEvent) {
  const url = new URL("https://www.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", event.title);
  url.searchParams.set(
    "dates",
    `${googleDate(event.startTime)}/${googleDate(event.endTime)}`,
  );
  if (event.details) url.searchParams.set("details", event.details);
  if (event.location) url.searchParams.set("location", event.location);
  return url.toString();
}
