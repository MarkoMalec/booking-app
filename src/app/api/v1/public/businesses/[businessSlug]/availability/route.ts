import type { NextRequest } from "next/server";
import { resolvePublicBusiness } from "~/lib/business/context";
import { publicAvailabilityQuerySchema } from "~/lib/public-booking/contracts";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";
import {
  generatePublicSlots,
  SchedulingError,
} from "~/lib/scheduling/slotGenerator";
import { resolvePublicLocation } from "~/lib/location/context";

type RouteContext = { params: Promise<{ businessSlug: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  const { businessSlug } = await context.params;
  const parsed = publicAvailabilityQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return publicJson(
      request,
      {
        error: "Invalid availability request.",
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

  try {
    const location = await resolvePublicLocation(
      business.id,
      parsed.data.locationSlug,
    );
    if (!location?.settings) {
      return publicJson(
        request,
        {
          error: parsed.data.locationSlug
            ? "Booking location not found."
            : "Choose a booking location before checking availability.",
        },
        { status: parsed.data.locationSlug ? 404 : 400 },
      );
    }
    const slots = await generatePublicSlots({
      businessId: business.id,
      locationId: location.id,
      workerId: parsed.data.workerId,
      serviceIds: parsed.data.serviceIds,
      date: parsed.data.date,
      maxSlots: parsed.data.maxSlots,
    });
    return publicJson(request, {
      version: "v1",
      businessSlug: business.slug,
      locationSlug: location.slug,
      timezone: location.timezone,
      // The customer books the whole visit. When the worker steps away inside
      // it is salon operations and stays off the public contract.
      slots: slots.map((slot) => ({
        ...slot,
        segments: slot.segments.map((segment) => ({
          serviceId: segment.serviceId,
          workerId: segment.workerId,
          startTime: segment.startTime,
          endTime: segment.endTime,
          timeZone: segment.timeZone,
          duration: segment.duration,
          price: segment.price,
        })),
      })),
    });
  } catch (error) {
    return publicJson(
      request,
      {
        error:
          error instanceof Error ? error.message : "Failed to generate slots.",
      },
      { status: error instanceof SchedulingError ? 400 : 500 },
    );
  }
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
