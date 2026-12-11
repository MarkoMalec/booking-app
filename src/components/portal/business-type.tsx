import {
  Flower2,
  Hand,
  LayoutGrid,
  Scissors,
  Sparkles,
  Store,
  type LucideIcon,
} from "lucide-react";
import type { PortalBusinessType } from "~/lib/portal/types";

export const BUSINESS_TYPE_ICONS: Record<PortalBusinessType, LucideIcon> = {
  NAIL_SALON: Hand,
  HAIR_SALON: Scissors,
  BARBER_SHOP: Store,
  BEAUTY_SALON: Sparkles,
  SPA: Flower2,
  OTHER: LayoutGrid,
};

/**
 * Cover art per business type, drawn from the sloth palette so a directory of
 * many brands still reads as one product. `ink` is the foreground that keeps
 * contrast on the matching background.
 */
export const BUSINESS_TYPE_TONES: Record<
  PortalBusinessType,
  { from: string; to: string; ink: string; ring: string }
> = {
  NAIL_SALON: { from: "#d86f3d", to: "#f0a679", ink: "#ffffff", ring: "rgba(255,255,255,0.22)" },
  HAIR_SALON: { from: "#183126", to: "#315744", ink: "#f3ecdd", ring: "rgba(243,236,221,0.16)" },
  BARBER_SHOP: { from: "#14251d", to: "#2a4a3b", ink: "#9ab9ae", ring: "rgba(154,185,174,0.2)" },
  BEAUTY_SALON: { from: "#efc7b0", to: "#f7e0d0", ink: "#183126", ring: "rgba(24,49,38,0.1)" },
  SPA: { from: "#9ab9ae", to: "#cfe0d8", ink: "#183126", ring: "rgba(24,49,38,0.1)" },
  OTHER: { from: "#e8dcc4", to: "#f3ecdd", ink: "#183126", ring: "rgba(24,49,38,0.1)" },
};

export function BusinessTypeIcon({
  type,
  className,
}: {
  type: PortalBusinessType;
  className?: string;
}) {
  const Icon = BUSINESS_TYPE_ICONS[type];
  return <Icon className={className} aria-hidden="true" />;
}
