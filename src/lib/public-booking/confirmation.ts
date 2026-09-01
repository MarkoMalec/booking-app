import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";
import { confirmationTokenSchema } from "~/lib/public-booking/contracts";
import type { PublicConfirmationDto } from "~/lib/public-booking/contracts";
import { hashConfirmationToken } from "~/lib/public-booking/token";
import { resolveCancellationAvailability } from "~/lib/public-booking/cancelBooking";
import {
  bookingAppearanceFromSettings,
  bookingAppearanceSelect,
} from "~/lib/public-booking/appearance";

/** How long the link stays usable after the visit is over. */
const TOKEN_GRACE_MS = 24 * 60 * 60 * 1000;
/** Floor for a booking whose end time is unknown or already behind us. */
const TOKEN_MINIMUM_LIFETIME_MS = 24 * 60 * 60 * 1000;

/**
 * The link a client uses to see their booking, and to cancel it.
 *
 * It has to outlive the wait: a visit booked three weeks out is worthless
 * behind a link that died on day one, and cancelling is exactly the thing a
 * client wants to do in week two. So the token expires a day after the visit
 * ends, never sooner than a day from now.
 */
export async function issueConfirmationToken(
  database: Prisma.TransactionClient,
  target: ({ bookingId: string } | { appointmentId: string }) & {
    endTime?: Date;
  },
) {
  const { endTime, ...link } = target;
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await database.bookingConfirmationToken.create({
    data: {
      ...link,
      tokenHash: hashConfirmationToken(token),
      expiresAt: new Date(
        Math.max(
          now + TOKEN_MINIMUM_LIFETIME_MS,
          (endTime?.getTime() ?? 0) + TOKEN_GRACE_MS,
        ),
      ),
    },
  });
  return token;
}

export async function getPublicBookingConfirmation(
  rawToken: string,
): Promise<PublicConfirmationDto | null> {
  const parsed = confirmationTokenSchema.safeParse(rawToken);
  if (!parsed.success) return null;

  const record = await prisma.bookingConfirmationToken.findFirst({
    where: {
      tokenHash: hashConfirmationToken(parsed.data),
      expiresAt: { gt: new Date() },
    },
    select: {
      booking: {
        select: {
          name: true,
          description: true,
          startTime: true,
          endTime: true,
          totalPrice: true,
          status: true,
          appointments: {
            orderBy: { bookingSequence: "asc" },
            select: {
              serviceId: true,
              startTime: true,
              endTime: true,
              price: true,
              status: true,
              service: { select: { name: true } },
              worker: { select: { user: { select: { name: true } } } },
            },
          },
          location: {
            select: {
              slug: true,
              name: true,
              addressLine1: true,
              city: true,
              contactPhone: true,
              timezone: true,
              settings: {
                select: {
                  clientCancellationEnabled: true,
                  clientCancellationCutoffMinutes: true,
                },
              },
            },
          },
          business: {
            select: {
              slug: true,
              settings: {
                select: {
                  businessName: true,
                  currency: true,
                  ...bookingAppearanceSelect,
                },
              },
            },
          },
        },
      },
      appointment: {
        select: {
          name: true,
          description: true,
          startTime: true,
          endTime: true,
          status: true,
          service: { select: { name: true } },
          worker: { select: { user: { select: { name: true } } } },
          location: {
            select: {
              slug: true,
              name: true,
              addressLine1: true,
              city: true,
              contactPhone: true,
              timezone: true,
              settings: {
                select: {
                  clientCancellationEnabled: true,
                  clientCancellationCutoffMinutes: true,
                },
              },
            },
          },
          business: {
            select: {
              slug: true,
              settings: {
                select: {
                  businessName: true,
                  currency: true,
                  contactPhone: true,
                  address: true,
                  timezone: true,
                  ...bookingAppearanceSelect,
                },
              },
            },
          },
        },
      },
    },
  });

  const source = record?.booking ?? record?.appointment;
  const settings = source?.business.settings;
  if (!source || !settings) return null;
  const segments = record?.booking
    ? record.booking.appointments.map((appointment) => ({
        serviceId: appointment.serviceId,
        name: appointment.service.name,
        worker: { name: appointment.worker.user.name ?? "Djelatnik" },
        startTime: appointment.startTime.toISOString(),
        endTime: appointment.endTime.toISOString(),
        price: appointment.price,
        status: appointment.status,
      }))
    : record?.appointment
      ? [
          {
            serviceId: 0,
            name: record.appointment.service.name,
            worker: {
              name: record.appointment.worker.user.name ?? "Djelatnik",
            },
            startTime: record.appointment.startTime.toISOString(),
            endTime: record.appointment.endTime.toISOString(),
            price: null,
            status: record.appointment.status,
          },
        ]
      : [];
  if (!segments.length) return null;

  return {
    version: "v1",
    cancellation: resolveCancellationAvailability({
      status: record?.booking?.status ?? record?.appointment?.status ?? "",
      startTime: source.startTime,
      policy: source.location.settings,
    }),
    business: {
      slug: source.business.slug,
      name: settings.businessName,
      contactPhone: source.location.contactPhone,
      address:
        [source.location.addressLine1, source.location.city]
          .filter(Boolean)
          .join(", ") || null,
      timezone: source.location.timezone,
      currency: settings.currency,
      location: {
        slug: source.location.slug,
        name: source.location.name,
      },
      appearance: bookingAppearanceFromSettings(settings),
    },
    booking: {
      name: source.name,
      description: source.description,
      startTime: source.startTime.toISOString(),
      endTime: source.endTime.toISOString(),
      status:
        record?.booking?.status ??
        (new Set(segments.map((segment) => segment.status)).size === 1
          ? segments[0]!.status
          : "mixed"),
      totalPrice: record?.booking?.totalPrice ?? null,
      segments: segments.map(({ status: _status, ...segment }) => segment),
    },
  };
}
