import type { BookingEmailData } from "./types.ts";

export const DEFAULT_EMAIL_LOCALE = "hr-HR";

export type EmailFormatter = ReturnType<typeof createEmailFormatter>;

export function createEmailFormatter(data: BookingEmailData) {
  const locale = data.locale ?? DEFAULT_EMAIL_LOCALE;
  const timeZone = data.business.timezone;

  const date = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  });
  const shortDate = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    timeZone,
  });
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
  const price = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: data.business.currency,
  });

  const capitalize = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1);

  return {
    locale,
    timeZone,
    date: (value: string | Date) => capitalize(date.format(new Date(value))),
    shortDate: (value: string | Date) => shortDate.format(new Date(value)),
    time: (value: string | Date) => time.format(new Date(value)),
    dateTime: (value: string | Date) =>
      `${capitalize(date.format(new Date(value)))} u ${time.format(new Date(value))}`,
    range: (from: string | Date, to: string | Date) =>
      `${time.format(new Date(from))} – ${time.format(new Date(to))}`,
    price: (value?: number | null) =>
      value === null || value === undefined ? null : price.format(value),
    duration: (from: string | Date, to: string | Date) => {
      const minutes = Math.max(
        0,
        Math.round(
          (new Date(to).getTime() - new Date(from).getTime()) / 60_000,
        ),
      );
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      if (hours === 0) return `${rest} min`;
      return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
    },
  };
}
