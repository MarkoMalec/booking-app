import { NextResponse } from "next/server";
import {
  findAdminBusinessContext,
  findStaffBusinessContext,
} from "~/lib/business/context";

export type AdminApiContext = {
  businessId: string;
  businessSlug: string;
  settingsId: number;
  userId: string;
  role: string;
};

async function apiContext(
  resolver: typeof findAdminBusinessContext,
  accessError: string,
): Promise<
  | { ok: true; context: AdminApiContext }
  | { ok: false; response: NextResponse }
> {
  const { session, membership } = await resolver();
  if (!session?.user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (!membership?.business.settings) {
    return {
      ok: false,
      response: NextResponse.json({ error: accessError }, { status: 403 }),
    };
  }
  return {
    ok: true,
    context: {
      businessId: membership.businessId,
      businessSlug: membership.business.slug,
      settingsId: membership.business.settings.id,
      userId: session.user.id,
      role: membership.role.name,
    },
  };
}

export async function requireAdminContext(): Promise<
  { ok: true; context: AdminApiContext } | { ok: false; response: NextResponse }
> {
  return apiContext(
    findAdminBusinessContext,
    "Administrator business access is not configured.",
  );
}

export function requireStaffContext() {
  return apiContext(
    findStaffBusinessContext,
    "Staff business access is not configured.",
  );
}

export async function requireAdmin() {
  const result = await requireAdminContext();
  return result.ok ? null : result.response;
}
