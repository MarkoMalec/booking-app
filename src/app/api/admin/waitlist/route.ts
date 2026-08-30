import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  reportNotification,
  sendWaitlistJoinedNotification,
} from "~/lib/email/notifications";
import { requireLocationPermission } from "~/lib/api/authorization";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { staffWaitlistEntrySchema } from "~/lib/waitlist/contracts";
import { createWaitlistEntry, WaitlistError } from "~/lib/waitlist/entries";

/** Staff adding a request they took over the phone or at the counter. */

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Neispravan zahtjev." }, { status: 400 });
  }
  const parsed = staffWaitlistEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Podaci nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const access = await requireLocationPermission(
    PERMISSIONS.WAITLIST_MANAGE,
    parsed.data.locationId,
  );
  if (!access.ok) return access.response;

  try {
    const created = await createWaitlistEntry({
      businessId: access.context.business.id,
      locationId: access.location.id,
      timezone: access.location.timezone,
      source: "STAFF",
      // Staff may add a client even where the public form is switched off:
      // MANUAL mode exists precisely for salons that want to keep the list
      // themselves.
      requireEnabled: false,
      entry: {
        ...parsed.data,
        phone: parsed.data.phone.length ? parsed.data.phone : null,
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
    return NextResponse.json(
      { entryId: created.id, alreadyOnList: created.existing },
      { status: created.existing ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof WaitlistError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Prijavu nije moguće spremiti." },
      { status: 500 },
    );
  }
}
