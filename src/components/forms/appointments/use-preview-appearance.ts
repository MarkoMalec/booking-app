"use client";

import { useEffect, useState } from "react";
import type { PublicBookingAppearanceDto } from "~/lib/public-booking/contracts";
import { bookingAppearanceSchema } from "~/lib/public-booking/appearance";

/**
 * The dashboard's widget preview shows unsaved "Izgled forme" changes on the
 * real form. It is the top window on the app's own origin, so only messages
 * from that origin count; anything else (a customer's site) is ignored, and
 * the hello below is only sent to our own dashboard.
 */
export function usePreviewAppearance(embedded: boolean) {
  const [draft, setDraft] = useState<PublicBookingAppearanceDto | null>(null);

  useEffect(() => {
    if (!embedded || window.top === window) return;
    // Reading a cross-origin top's location throws: that is a customer's site.
    try {
      if (window.top?.location.origin !== window.location.origin) return;
    } catch {
      return;
    }
    const receive = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin) return;
      const message = event.data as { type?: unknown; appearance?: unknown };
      if (message?.type !== "booking:preview-appearance") return;
      const parsed = bookingAppearanceSchema.safeParse(message.appearance);
      if (parsed.success) setDraft(parsed.data);
    };
    window.addEventListener("message", receive);
    window.top?.postMessage(
      { type: "booking:preview-hello", version: 1 },
      window.location.origin,
    );
    return () => window.removeEventListener("message", receive);
  }, [embedded]);

  return draft;
}
