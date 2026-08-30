import { after } from "next/server";
import type { NextRequest } from "next/server";
import { resolvePublicBusiness } from "~/lib/business/context";
import {
  canUseWaitlist,
  WAITLIST_DISABLED_MESSAGE,
} from "~/lib/billing/publicAccess";
import {
  reportNotification,
  sendWaitlistJoinedNotification,
} from "~/lib/email/notifications";
import { resolvePublicLocation } from "~/lib/location/context";
import {
  publicBusinessSlugSchema,
  publicLocationSlugSchema,
} from "~/lib/public-booking/contracts";
import {
  publicJson,
  publicOptions,
  rejectDisallowedPublicOrigin,
} from "~/lib/public-booking/cors";
import { publicWaitlistRequestSchema } from "~/lib/waitlist/contracts";
import { createWaitlistEntry, WaitlistError } from "~/lib/waitlist/entries";

/**
 * "Tell me when something frees up."
 *
 * Deliberately without an Idempotency-Key: a waiting-list request is not a
 * booking, and the natural key -- same client, same services, overlapping
 * window -- de-duplicates far better than a header the form would have to keep
 * across a refresh.
 */

const MAX_BODY_BYTES = 8 * 1024;
type RouteContext = { params: Promise<{ businessSlug: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const rejected = rejectDisallowedPublicOrigin(request);
  if (rejected) return rejected;

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return publicJson(
      request,
      { error: "Zahtjev je prevelik." },
      { status: 413 },
    );
  }

  const { businessSlug } = await context.params;
  if (!publicBusinessSlugSchema.safeParse(businessSlug).success) {
    return publicJson(request, { error: "Salon nije pronađen." }, { status: 404 });
  }
  const rawLocationSlug = request.nextUrl.searchParams.get("locationSlug");
  const locationSlug = rawLocationSlug
    ? publicLocationSlugSchema.safeParse(rawLocationSlug)
    : null;
  if (locationSlug && !locationSlug.success) {
    return publicJson(
      request,
      { error: "Lokacija nije ispravna." },
      { status: 400 },
    );
  }

  try {
    const parsed = publicWaitlistRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return publicJson(
        request,
        {
          error:
            parsed.error.issues[0]?.message ?? "Podaci prijave nisu ispravni.",
          issues: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }
    const business = await resolvePublicBusiness(businessSlug);
    if (!business?.settings || business.slug !== businessSlug) {
      return publicJson(
        request,
        { error: "Salon nije pronađen." },
        { status: 404 },
      );
    }
    if (!(await canUseWaitlist(business.id))) {
      return publicJson(
        request,
        { error: WAITLIST_DISABLED_MESSAGE, code: "WAITLIST_DISABLED" },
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
        { error: "Lokacija nije pronađena." },
        { status: rawLocationSlug ? 404 : 400 },
      );
    }

    const created = await createWaitlistEntry({
      businessId: business.id,
      locationId: location.id,
      timezone: location.timezone,
      source: "ONLINE",
      requireEnabled: true,
      entry: {
        ...parsed.data,
        email: parsed.data.email?.length ? parsed.data.email : null,
        note: parsed.data.note?.length ? parsed.data.note : null,
      },
    });
    if (created.token) {
      const { id, token } = created;
      after(() =>
        reportNotification(
          "waitlist joined",
          sendWaitlistJoinedNotification(id, token),
        ),
      );
    }
    return publicJson(
      request,
      {
        version: "v1",
        entryId: created.id,
        alreadyOnList: created.existing,
      },
      { status: created.existing ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return publicJson(
        request,
        { error: "Neispravan zahtjev." },
        { status: 400 },
      );
    }
    if (error instanceof WaitlistError) {
      return publicJson(
        request,
        { error: error.message, code: error.code },
        { status: error.code === "DISABLED" ? 403 : 400 },
      );
    }
    return publicJson(
      request,
      { error: "Prijavu na listu čekanja nije moguće spremiti." },
      { status: 500 },
    );
  }
}

export function OPTIONS(request: NextRequest) {
  return publicOptions(request);
}
