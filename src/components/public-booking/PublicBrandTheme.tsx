import type { ReactNode } from "react";
import {
  bookingFontStack,
  bookingThemeVariables,
} from "~/lib/public-booking/appearance";
import type { PublicBookingAppearanceDto } from "~/lib/public-booking/contracts";

/**
 * Puts a business's identity palette on every page a client can reach.
 *
 * Without it a public page falls through to the stock `:root` palette in
 * `~/styles/globals.css` — the golden `--primary` — so a salon's confirmation
 * and waiting-list links look like a different product than the booking form
 * they came from. The variables land on a wrapper element, which means every
 * `bg-primary` / `text-muted-foreground` / `border` below it, including the
 * shared `Button`, follows the business without touching a single component.
 */
export function PublicBrandTheme({
  appearance,
  children,
}: {
  appearance: PublicBookingAppearanceDto;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        ...bookingThemeVariables(appearance),
        backgroundColor: appearance.backgroundColor,
        color: appearance.textColor,
        fontFamily: bookingFontStack(appearance.fontFamily),
      }}
    >
      {children}
    </div>
  );
}
