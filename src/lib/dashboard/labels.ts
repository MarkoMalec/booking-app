import { formatInTimeZone } from "date-fns-tz";

/**
 * Croatian wording and formatting for the overview page.
 *
 * Kept out of the components because every card phrases the same handful of
 * quantities, and a dashboard that says "2 termina" in one card and
 * "2 termini" in the next reads as broken software.
 */

/**
 * Croatian plural: 1 klijent, 2-4 klijenta, 5+ klijenata, and again from 21.
 * The teens are the exception -- 11 klijenata, not 11 klijent.
 */
export function plural(count: number, one: string, few: string, many: string) {
  const lastDigit = Math.abs(count) % 10;
  const lastTwoDigits = Math.abs(count) % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return one;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) {
    return few;
  }
  return many;
}

export function appointmentsLabel(count: number) {
  return `${count} ${plural(count, "termin", "termina", "termina")}`;
}

export function clientsLabel(count: number) {
  return `${count} ${plural(count, "klijent", "klijenta", "klijenata")}`;
}

export function daysLabel(count: number) {
  return `${count} ${plural(count, "dan", "dana", "dana")}`;
}

/** Greeted by the location's own clock, not the browser's. */
export function greetingFor(hour: number) {
  if (hour < 5) return "Dobra noć";
  if (hour < 11) return "Dobro jutro";
  if (hour < 18) return "Dobar dan";
  return "Dobra večer";
}

export function firstName(name?: string | null) {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  return trimmed.split(/\s+/)[0] ?? null;
}

/** "nedjelja, 30. kolovoza 2026." */
export function longDateLabel(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("hr-HR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(date);
}

export function timeLabel(date: Date | string, timeZone: string) {
  return formatInTimeZone(date, timeZone, "HH:mm");
}

export function dayMonthLabel(date: Date | string, timeZone: string) {
  return formatInTimeZone(date, timeZone, "dd.MM.");
}

/** "ned", "pon" -- axis labels for the load chart. */
export function shortWeekdayLabel(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("hr-HR", { weekday: "short", timeZone })
    .format(date)
    .replace(".", "");
}

/** "Petak, 4. rujna" -- a chart tooltip's heading, so it opens like a sentence. */
export function dayTitleLabel(date: Date, timeZone: string) {
  const label = new Intl.DateTimeFormat("hr-HR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function moneyLabel(value: number, currency: string) {
  return new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

/** "6 h 30 min" -- rostered and sold time both read better than raw minutes. */
export function durationLabel(minutes: number) {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** "za 25 min" / "za 2 h" / "u tijeku" -- countdown to the next visit. */
export function countdownLabel(start: Date, now: Date) {
  const minutes = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return "u tijeku";
  if (minutes < 60) return `za ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `za ${hours} ${plural(hours, "sat", "sata", "sati")}`;
  const days = Math.round(hours / 24);
  return `za ${daysLabel(days)}`;
}

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Čeka potvrdu",
  CONFIRMED: "Potvrđeno",
  CHECKED_IN: "Klijent je stigao",
  IN_PROGRESS: "U tijeku",
  COMPLETED: "Završeno",
  CANCELLED_CLIENT: "Klijent je otkazao",
  CANCELLED_SALON: "Otkazano",
  NO_SHOW: "Nije došao/la",
};
