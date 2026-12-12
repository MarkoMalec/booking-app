"use client";

import { cn } from "~/lib/utils";
import { portalOpenStatus } from "~/lib/portal/hours";
import type { PortalClosure, PortalOpeningHour } from "~/lib/portal/types";
import { useNow } from "./use-now";

/**
 * "Otvoreno do 21:00" with a live dot. Renders an invisible placeholder of the
 * same height until the visitor's clock is known, so cards never jump.
 */
export function OpenStatus({
  hours,
  timezone,
  closures,
  variant = "plain",
  className,
}: {
  hours: PortalOpeningHour[];
  timezone: string;
  closures?: PortalClosure[];
  variant?: "plain" | "pill" | "onDark";
  className?: string;
}) {
  const now = useNow();
  if (!hours.length) return null;
  if (!now) {
    return (
      <span
        aria-hidden="true"
        className={cn("inline-block h-5 w-28 rounded-full bg-current opacity-[0.06]", className)}
      />
    );
  }
  const status = portalOpenStatus(hours, timezone, now, closures);
  const dot = status.open
    ? status.closingSoon
      ? "bg-amber-500"
      : "bg-emerald-500"
    : "bg-sloth-clay";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium",
        variant === "pill" &&
          "rounded-full bg-white/90 px-2.5 py-1 text-sloth-ink shadow-xs backdrop-blur-sm",
        variant === "plain" && "text-sloth-ink/70",
        variant === "onDark" && "text-white/85",
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        {status.open && (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:hidden",
              dot,
            )}
          />
        )}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", dot)} />
      </span>
      {status.label}
    </span>
  );
}
