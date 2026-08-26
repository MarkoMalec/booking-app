import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "~/lib/prisma";
import { confirmationTokenSchema } from "~/lib/public-booking/contracts";
import type { PublicConfirmationDto } from "~/lib/public-booking/contracts";
import { hashConfirmationToken } from "~/lib/public-booking/token";

const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000;

export async function issueConfirmationToken(
  database: Prisma.TransactionClient,
  target: { bookingId: string } | { appointmentId: string },
) {
  const token = randomBytes(32).toString("base64url");
  await database.bookingConfirmationToken.create({
    data: {
      ...target,
      tokenHash: hashConfirmationToken(token),
      expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS),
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
            },
          },
          business: {
            select: {
              slug: true,
              settings: {
                select: { businessName: true, currency: true },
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
