import { Prisma } from "@prisma/client";
import { after } from "next/server";
import type { NextRequest } from "next/server";
import { resolvePublicBusiness } from "~/lib/business/context";
import {
  canAcceptPublicBookings,
  PUBLIC_BOOKING_DISABLED_MESSAGE,
} from "~/lib/billing/publicAccess";
import {
  idempotencyKeySchema,
  publicAppointmentRequestSchema,
  publicBusinessSlugSchema,
  publicLocationSlugSchema,
} from "~/lib/public-booking/contracts";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";
import {
  ClientIdentityConflictError,
  createPublicAppointment,
  IdempotencyConflictError,
  isPublicBookingOverlapError,
  SchedulingError,
} from "~/lib/public-booking/createAppointment";
import {
  reportNotification,
  sendBookingConfirmedNotification,
} from "~/lib/email/notifications";
import { resolvePublicLocation } from "~/lib/location/context";
import { broadcastAppointmentInvalidation } from "~/lib/realtime/appointments";

const MAX_BODY_BYTES = 16 * 1024;
type RouteContext = { params: Promise<{ businessSlug: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return publicJson(
      request,
      { error: "Request body is too large." },
      { status: 413 },
    );
  }

  const { businessSlug } = await context.params;
  if (!publicBusinessSlugSchema.safeParse(businessSlug).success) {
    return publicJson(
      request,
      { error: "Booking business not found." },
      { status: 404 },
    );
  }
  const idempotencyKey = idempotencyKeySchema.safeParse(
    request.headers.get("idempotency-key"),
  );
  if (!idempotencyKey.success) {
    return publicJson(
      request,
      { error: "A valid Idempotency-Key header is required." },
      { status: 400 },
    );
  }
  const rawLocationSlug = request.nextUrl.searchParams.get("locationSlug");
  const locationSlug = rawLocationSlug
    ? publicLocationSlugSchema.safeParse(rawLocationSlug)
    : null;
  if (locationSlug && !locationSlug.success) {
    return publicJson(
      request,
      { error: "A valid booking location is required." },
      { status: 400 },
    );
  }

  try {
    const parsed = publicAppointmentRequestSchema.safeParse(
      await request.json(),
    );
    if (!parsed.success) {
      return publicJson(
        request,
        {
          error: "Invalid appointment request.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }
    const business = await resolvePublicBusiness(businessSlug);
    if (!business?.settings || business.slug !== businessSlug) {
      return publicJson(
        request,
        { error: "Booking business not found." },
        { status: 404 },
      );
    }
    // A demo business renders its booking page in full but must never take a
    // real booking. Refused here rather than in the catalog so the owner can
    // still see and demonstrate the flow.
    if (!(await canAcceptPublicBookings(business.id))) {
      return publicJson(
        request,
        { error: PUBLIC_BOOKING_DISABLED_MESSAGE, code: "BOOKING_DISABLED" },
        { status: 403 },
      );
    }

    const location = await resolvePublicLocation(
      business.id,
      locationSlug?.success ? locationSlug.data : undefined,
    );
    if (!location?.settings) {
      return publicJson(
        request,
        {
          error: rawLocationSlug
            ? "Booking location not found."
            : "Choose a booking location before continuing.",
        },
        { status: rawLocationSlug ? 404 : 400 },
      );
    }

    const result = await createPublicAppointment({
      business: { ...business, locationId: location.id },
      data: parsed.data,
      idempotencyKey: idempotencyKey.data,
    });
    if (!result.replayed) {
      after(() =>
        Promise.all([
          broadcastAppointmentInvalidation([location.id]),
          reportNotification(
            "booking confirmed",
            sendBookingConfirmedNotification({ bookingId: result.bookingId }),
          ),
        ]),
      );
    }
    const confirmationUrl = new URL("/confirmation", request.nextUrl.origin);
    confirmationUrl.searchParams.set("token", result.confirmationToken);
    return publicJson(
      request,
      {
        version: "v1",
        bookingId: result.bookingId,
        confirmationToken: result.confirmationToken,
        confirmationUrl: confirmationUrl.toString(),
      },
      { status: result.replayed ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return publicJson(
        request,
        { error: "Malformed JSON body." },
        { status: 400 },
      );
    }
    if (error instanceof IdempotencyConflictError) {
      return publicJson(request, { error: error.message }, { status: 409 });
    }
    if (
      error instanceof ClientIdentityConflictError ||
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002")
    ) {
      return publicJson(
        request,
        { error: "The booking could not be safely retried." },
        { status: 409 },
      );
    }
    if (
      isPublicBookingOverlapError(error) ||
      (error instanceof SchedulingError && error.code === "NOT_AVAILABLE")
    ) {
      return publicJson(
        request,
        { error: "The selected time is no longer available." },
        { status: 409 },
      );
    }
    if (error instanceof SchedulingError) {
      return publicJson(request, { error: error.message }, { status: 400 });
    }
    return publicJson(
      request,
      { error: "Failed to create appointment." },
      { status: 500 },
    );
  }
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
