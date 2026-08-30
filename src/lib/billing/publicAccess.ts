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
