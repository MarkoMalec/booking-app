"use client";

import { useEffect, useRef } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { hr } from "date-fns/locale";
import { ArrowDown, ArrowLeft, ArrowRight, CalendarCheck, LoaderCircle, X } from "lucide-react";
import { Form } from "~/components/ui/form";
import { BookingStep } from "~/components/forms/appointments/booking-step";
import { cn } from "~/lib/utils";
import { formatPortalDuration, formatPortalPrice } from "~/lib/portal/types";
import {
  SERVICES_SECTION_ID,
  scrollToServices,
  useProfileBooking,
} from "./booking-context";
import { ServicesSection } from "./services-section";

const FORM_ID = "portal-booking-form";

/**
 * The services section doubles as the booking screen: step 1 is the price
 * list itself, later steps take its place while the island drives the flow.
 * On phones it opens as a full-screen sheet, like the embeddable widget.
 */
export function BookingPanel() {
  const flow = useProfileBooking();
  const { step, catalog, sheetOpen } = flow;
  const listing = step <= 1;
  const firstRender = useRef(true);

  // A new step replaces the content above the fold; bring its top back into view.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const section = document.getElementById(SERVICES_SECTION_ID);
    if (!section) return;
    if (section.scrollTop > 0) section.scrollTo({ top: 0 }); // the phone sheet scrolls itself
    else if (section.getBoundingClientRect().top < 0) scrollToServices();
  }, [step]);

  return (
    <section
      id={SERVICES_SECTION_ID}
      aria-labelledby="usluge-naslov"
      data-booking-step={listing ? undefined : step}
      className={cn(
        "scroll-mt-20 sm:scroll-mt-24",
        sheetOpen &&
          "max-md:fixed max-md:inset-0 max-md:z-[60] max-md:overflow-y-auto max-md:overscroll-contain max-md:bg-sloth-cream max-md:px-4 max-md:pb-32 max-md:animate-in max-md:fade-in-0 max-md:slide-in-from-bottom-8 max-md:duration-300 motion-reduce:animate-none",
      )}
    >
      {sheetOpen && (
        <div className="sticky top-0 z-40 -mx-4 flex h-16 items-center gap-3 border-b border-sloth-ink/[0.06] bg-sloth-cream/95 px-4 backdrop-blur-md md:hidden">
          <p className="min-w-0 flex-1 truncate text-base font-semibold tracking-[-0.03em] text-sloth-ink">
            {catalog.business.name}
          </p>
          <button
            type="button"
            onClick={flow.closeBooking}
            aria-label="Zatvori rezervaciju"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sloth-ink text-sloth-cream transition-colors hover:bg-sloth-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
      <p
        className={cn(
          "text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45",
          sheetOpen && "max-md:mt-6",
        )}
      >
        {listing ? "Cjenik" : `Korak ${step} od 4`}
      </p>
      <h2
        id="usluge-naslov"
        className="mb-4 mt-2 text-2xl font-semibold tracking-[-0.04em] text-sloth-ink sm:text-3xl"
      >
        {listing ? "Usluge" : "Rezervacija"}
      </h2>
      {listing ? (
        <ServicesSection categories={catalog.categories} currency={catalog.business.currency} />
      ) : (
        <Form {...flow.form}>
          <form
            id={FORM_ID}
            onSubmit={flow.submit}
            key={step}
            className="rounded-[1.75rem] bg-[#fffdf8] p-4 shadow-portal ring-1 ring-sloth-ink/5 animate-in fade-in-0 slide-in-from-bottom-2 duration-300 motion-reduce:animate-none sm:p-6"
          >
            <BookingStep flow={flow} withNavigation={false} />
          </form>
        </Form>
      )}
    </section>
  );
}

/** Fixed bottom bar, app-style: what is picked so far, back, and the next move. */
export function BookingIsland() {
  const flow = useProfileBooking();
  const { step, selectedServices, selectedTime, catalog, isMutating } = flow;
  const [first] = selectedServices;
  const shell =
    "pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-6";
  const bar =
    "pointer-events-auto flex w-full max-w-xl items-center gap-2 rounded-[1.75rem] bg-sloth-ink p-2 text-sloth-cream shadow-[0_18px_40px_-14px_rgba(24,49,38,0.6)] animate-in fade-in-0 slide-in-from-bottom-4 duration-500 motion-reduce:animate-none";

  if (!first) {
    const prices = catalog.categories.flatMap((category) =>
      category.services.map((service) => service.price),
    );
    return (
      <div className={shell}>
        <button
          type="button"
          onClick={() => flow.openBooking()}
          className={cn(bar, "group text-left transition-colors hover:bg-sloth-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2")}
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sloth-clay">
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 px-1">
            <span className="block truncate text-sm font-semibold">Rezerviraj termin</span>
            <span className="block truncate text-xs text-sloth-cream/60">
              Odaberite uslugu
              {prices.length > 0 &&
                ` · od ${formatPortalPrice(Math.min(...prices), catalog.business.currency)}`}
            </span>
          </span>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sloth-cream text-sloth-ink transition-transform group-hover:translate-y-0.5 motion-reduce:transition-none">
            <ArrowDown className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>
      </div>
    );
  }

  const price =
    selectedTime?.totalPrice ??
    selectedServices.reduce((total, service) => total + service.price, 0);
  const minutes =
    selectedTime?.totalServiceMinutes ??
    selectedServices.reduce((total, service) => total + service.duration, 0);
  const when = selectedTime
    ? formatInTimeZone(
        selectedTime.start,
        selectedTime.timeZone ?? catalog.business.timezone,
        "EEE d.M. 'u' HH:mm",
        { locale: hr },
      )
    : formatPortalDuration(minutes);

  const primary =
    step === 4
      ? { label: "Potvrdi termin", type: "submit" as const, disabled: isMutating || flow.isDemo }
      : step === 2
        ? null // choosing a specialist advances on its own
        : { label: "Nastavi", type: "button" as const, disabled: !flow.canGoNext };

  return (
    <div className={shell}>
      <div className={bar}>
        {step > 1 ? (
          <button
            type="button"
            onClick={flow.goToPreviousStep}
            aria-label="Natrag"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sloth-clay text-base font-semibold"
          >
            {selectedServices.length}
          </span>
        )}
        <div className="min-w-0 flex-1 px-1" aria-live="polite">
          <p className="truncate text-sm font-semibold">
            {first.name}
            {selectedServices.length > 1 && (
              <span className="font-normal text-sloth-cream/60"> +{selectedServices.length - 1}</span>
            )}
          </p>
          <p className="truncate text-xs text-sloth-cream/60">
            {when} · {formatPortalPrice(price, catalog.business.currency)}
          </p>
        </div>
        {primary && (
          <button
            type={primary.type}
            form={primary.type === "submit" ? FORM_ID : undefined}
            onClick={
              primary.type === "button"
                ? () => {
                    flow.goToNextStep();
                    flow.openBooking();
                  }
                : undefined
            }
            disabled={primary.disabled}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-sloth-cream px-5 text-sm font-semibold text-sloth-ink transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay disabled:opacity-40"
          >
            {isMutating && step === 4 ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-label="Spremanje" />
            ) : (
              <>
                {primary.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
