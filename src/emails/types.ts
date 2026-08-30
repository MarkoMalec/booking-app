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

/** The window a client asked to be waited for, as stored on the entry. */
export type WaitlistEmailWindow = {
  /** ISO timestamps at midday, so a time-zone shift cannot move the day. */
  earliestDate: string;
  latestDate: string;
  /** Local weekdays (0 = Sunday). Empty means every day in the range. */
  daysOfWeek: number[];
  earliestTime?: string | null;
  latestTime?: string | null;
};

export type BookingEmailWaitlist = {
  window: WaitlistEmailWindow;
  serviceNames: string[];
  /** Null when the client accepted any available employee. */
  workerName?: string | null;
  /** WAITLIST_OFFER: when the client must have answered by. */
  respondBy?: string | null;
  /** WAITLIST_OFFER: the slot is held for this client alone until `respondBy`. */
  exclusive?: boolean;
  /** WAITLIST_CLOSED: why the request is no longer open. */
  closedReason?: string | null;
  /** Claim the offer, or manage the request. */
  actionUrl?: string | null;
  /** Turn the offer down without waiting for it to lapse. */
  declineUrl?: string | null;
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
  /** Waiting-list payload, rendered by the three WAITLIST_* templates. */
  waitlist?: BookingEmailWaitlist | null;
  /** BCP 47 locale used for dates, numbers and currency. */
  locale?: string;
};
