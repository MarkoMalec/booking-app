import type { Prisma } from "@prisma/client";
import type { BookingEmailData } from "~/emails/types";
import { env } from "~/env";
import { prisma } from "~/lib/prisma";
import { issueConfirmationToken } from "~/lib/public-booking/confirmation";

/**
 * Turns a booking (or a stand-alone staff-created appointment) into the payload
 * every template consumes. One place builds it so confirmation, cancellation,
 * reminder and change e-mails always describe a visit the same way.
 */

const sourceSelect = {
  name: true,
  email: true,
  locationId: true,
  description: true,
  startTime: true,
  endTime: true,
  location: {
    select: {
      slug: true,
      name: true,
      addressLine1: true,
      city: true,
      contactPhone: true,
      timezone: true,
    },
  },
  business: {
    select: {
      id: true,
      slug: true,
      settings: {
        select: {
          businessName: true,
          currency: true,
          contactPhone: true,
          contactEmail: true,
        },
      },
    },
  },
} satisfies Prisma.BookingSelect & Prisma.AppointmentSelect;

const segmentSelect = {
  startTime: true,
  endTime: true,
  price: true,
  service: { select: { name: true } },
  worker: { select: { user: { select: { name: true } } } },
} satisfies Prisma.AppointmentSelect;

export type BookingEmailContext = {
  businessId: string;
  locationId: string;
  recipientEmail: string | null;
  data: BookingEmailData;
};

/** Absolute origin used for self-service links; links are omitted without it. */
function appOrigin() {
  const configured = env.APP_URL ?? env.AUTH_URL;
  return configured ? configured.replace(/\/+$/, "") : null;
}

export async function buildBookingEmailData(
  target: { bookingId: string } | { appointmentId: string },
  database: Prisma.TransactionClient = prisma,
): Promise<BookingEmailContext | null> {
  const source =
    "bookingId" in target
      ? await database.booking.findUnique({
          where: { id: target.bookingId },
          select: {
            ...sourceSelect,
            totalPrice: true,
            appointments: {
              orderBy: { bookingSequence: "asc" },
              select: segmentSelect,
            },
          },
        })
      : await database.appointment.findUnique({
          where: { id: target.appointmentId },
          select: {
            ...sourceSelect,
            ...segmentSelect,
            bookingId: true,
            booking: {
              select: {
                id: true,
                totalPrice: true,
                appointments: {
                  orderBy: { bookingSequence: "asc" },
                  select: segmentSelect,
                },
              },
            },
          },
        });

  if (!source?.business.settings) return null;

  // A grouped booking describes the whole visit; a stand-alone appointment is
  // its own single segment.
  const grouped = "booking" in source && source.booking ? source.booking : null;
  const rawSegments =
    "appointments" in source
      ? source.appointments
      : (grouped?.appointments ?? [source]);
  if (rawSegments.length === 0) return null;

  const segments = rawSegments.map((segment) => ({
    serviceName: segment.service.name,
    workerName: segment.worker.user.name ?? "Djelatnik",
    startTime: segment.startTime.toISOString(),
    endTime: segment.endTime.toISOString(),
    price: segment.price,
  }));
  const totalPrice =
    "totalPrice" in source
      ? source.totalPrice
      : (grouped?.totalPrice ??
        segments.reduce<number | null>(
          (total, segment) =>
            segment.price === null ? total : (total ?? 0) + segment.price,
          null,
        ));

  const origin = appOrigin();
  // The link that lets the client see and cancel their visit. It is minted per
  // e-mail rather than reused, because the token is stored hashed and there is
  // nothing to read back; it expires a day after the visit either way. Without
  // this the cancel page exists but nobody can reach it.
  const manageToken =
    origin && source.email
      ? await issueConfirmationToken(database, {
          ...target,
          endTime: source.endTime,
        })
      : null;
  const { settings, slug } = source.business;
  const address =
    [source.location.addressLine1, source.location.city]
      .filter(Boolean)
      .join(", ") || null;

  return {
    businessId: source.business.id,
    locationId: source.locationId,
    recipientEmail: source.email,
    data: {
      business: {
        name: settings.businessName,
        timezone: source.location.timezone,
        currency: settings.currency,
        contactPhone: source.location.contactPhone ?? settings.contactPhone,
        contactEmail: settings.contactEmail,
        websiteUrl: null,
      },
      location: {
        name: source.location.name,
        address,
        contactPhone: source.location.contactPhone,
      },
      booking: {
        reference: null,
        customerName: source.name,
        startTime: segments[0]?.startTime ?? source.startTime.toISOString(),
        endTime:
          segments[segments.length - 1]?.endTime ??
          source.endTime.toISOString(),
        totalPrice,
        note: source.description,
        segments,
      },
      manageUrl: manageToken
        ? `${origin}/confirmation?token=${encodeURIComponent(manageToken)}`
        : null,
      rebookUrl: origin
        ? `${origin}/book/${encodeURIComponent(slug)}/${encodeURIComponent(source.location.slug)}`
        : null,
    },
  };
}
