"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from "react";
import {
  useBookingFlow,
  type BookingFlow,
} from "~/components/forms/appointments/use-booking-flow";
import type { PublicBookingCatalogDto } from "~/lib/public-booking/contracts";

export const SERVICES_SECTION_ID = "usluge";
const PHONE_QUERY = "(max-width: 767px)";

type ProfileBooking = BookingFlow & {
  /** Phones only: the services section is open as a full-screen sheet. */
  sheetOpen: boolean;
  /**
   * Phones: open the sheet, keeping `anchor` (a tapped row) in view.
   * Larger screens: scroll to the services, unless called from inside them.
   */
  openBooking: (anchor?: HTMLElement) => void;
  closeBooking: () => void;
};

const BookingContext = createContext<ProfileBooking | null>(null);

export function useProfileBooking() {
  const value = useContext(BookingContext);
  if (!value) {
    throw new Error("useProfileBooking must be used inside ProfileBookingProvider");
  }
  return value;
}

/** The profile's booking flow: the same state machine as the embeddable form. */
export function ProfileBookingProvider({
  catalog,
  children,
}: {
  catalog: PublicBookingCatalogDto;
  children: ReactNode;
}) {
  const flow = useBookingFlow({ initialCatalog: catalog });
  // A shared deep link (`?step=2…`) lands inside the flow. Off phones the sheet styles don't apply.
  const [sheetOpen, setSheetOpen] = useState(flow.step > 1);

  const openBooking = (anchor?: HTMLElement) => {
    if (!window.matchMedia(PHONE_QUERY).matches) return anchor ? undefined : scrollToServices();
    setSheetOpen(true);
    if (anchor) requestAnimationFrame(() => anchor.scrollIntoView({ block: "center" }));
  };

  const closeBooking = () => {
    setSheetOpen(false);
    flow.backToServices();
  };
  const onEscape = useEffectEvent(closeBooking);

  // Lock the page behind the sheet; Escape closes it.
  useEffect(() => {
    if (!sheetOpen) return;
    const query = window.matchMedia(PHONE_QUERY);
    const sync = () => {
      document.body.style.overflow = query.matches ? "hidden" : "";
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && query.matches) onEscape();
    };
    sync();
    query.addEventListener("change", sync);
    window.addEventListener("keydown", onKey);
    return () => {
      query.removeEventListener("change", sync);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [sheetOpen]);

  return (
    <BookingContext.Provider value={{ ...flow, sheetOpen, openBooking, closeBooking }}>
      {children}
    </BookingContext.Provider>
  );
}

export function scrollToServices() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById(SERVICES_SECTION_ID)
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** "Rezerviraj termin" button usable anywhere inside the provider. */
export function BookButton({
  className,
  children = "Rezerviraj termin",
}: {
  className?: string;
  children?: ReactNode;
}) {
  const { openBooking } = useProfileBooking();
  return (
    <button type="button" onClick={() => openBooking()} className={className}>
      {children}
    </button>
  );
}
