import { prisma } from "../prisma.ts";
import { resolveEntitlements, SUBSCRIPTION_SELECT } from "./entitlements.ts";

/**
 * Whether a business may accept bookings from the outside world.
 *
 * This is the line that separates a demo from a working salon. The public page
 * itself stays fully visible -- an owner evaluating the product needs to see
 * their own booking flow, branding and live slots -- but the write is refused
 * here, so no real client can ever be booked on an unpaid account.
 */
export async function canAcceptPublicBookings(
  businessId: string,
): Promise<boolean> {
  const subscription = await prisma.subscription.findUnique({
    where: { businessId },
    select: SUBSCRIPTION_SELECT,
  });
  return resolveEntitlements(subscription).features.publicBooking;
}

export const PUBLIC_BOOKING_DISABLED_MESSAGE =
  "Online rezervacije za ovaj salon trenutno nisu aktivne. Molimo kontaktirajte salon izravno.";

/**
 * Whether a business may run a waiting list. Checked in the engine as well as
 * at the public endpoint, so a location whose plan lapses stops making offers
 * rather than holding slots for e-mails that can no longer be delivered.
 */
export async function canUseWaitlist(businessId: string): Promise<boolean> {
  const subscription = await prisma.subscription.findUnique({
    where: { businessId },
    select: SUBSCRIPTION_SELECT,
  });
  return resolveEntitlements(subscription).features.waitlist;
}

export const WAITLIST_DISABLED_MESSAGE =
  "Lista čekanja za ovaj salon trenutno nije dostupna. Molimo kontaktirajte salon izravno.";
