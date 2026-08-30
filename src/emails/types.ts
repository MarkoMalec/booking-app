import type { EmailTemplateType } from "../lib/email/design.ts";

export type { EmailTemplateType };

export type BookingEmailBusiness = {
  name: string;
  /** IANA time zone used to render every date in the customer's salon time. */
  timezone: string;
  /** ISO 4217 code used for price formatting. */
  currency: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
};

export type BookingEmailLocation = {
  name: string;
  address?: string | null;
  contactPhone?: string | null;
};

export type BookingEmailSegment = {
  serviceName: string;
  workerName: string;
  /** ISO timestamp. */
  startTime: string;
  /** ISO timestamp. */
  endTime: string;
  price?: number | null;
};

export type BookingEmailBooking = {
  /** Short human reference shown to the customer, e.g. the booking id. */
  reference?: string | null;
  customerName: string;
  /** ISO timestamp of the first service. */
  startTime: string;
  /** ISO timestamp of the last service. */
  endTime: string;
  totalPrice?: number | null;
  note?: string | null;
  segments: BookingEmailSegment[];
};

export type BookingEmailData = {
  business: BookingEmailBusiness;
  location: BookingEmailLocation;
  booking: BookingEmailBooking;
  /** Previous appointment window, rendered by the "changed" template. */
  previous?: { startTime: string; endTime: string } | null;
  /** Optional reason, rendered by the "cancelled" template. */
  cancellationReason?: string | null;
  /** Self-service link (reschedule / cancel / view booking). */
  manageUrl?: string | null;
  /** New-booking link, used by the "cancelled" template. */
  rebookUrl?: string | null;
  /** BCP 47 locale used for dates, numbers and currency. */
  locale?: string;
};
