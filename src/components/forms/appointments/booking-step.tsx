"use client";

import { ArrowLeft, BellRing, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import ServiceSelector from "./service-selector";
import WorkerSelector from "./worker-selector";
import DateSelector from "./date-selector";
import TimeSelector from "./time-selector";
import { UserFields } from "./user-info-inputs";
import { LocationSelector } from "./location-selector";
import { WaitlistPanel } from "./waitlist-panel";
import type { BookingFlow } from "./use-booking-flow";

/**
 * The body of the current booking step. `withNavigation` off leaves the
 * back/confirm controls to the host (the portal's bottom island).
 */
export function BookingStep({
  flow,
  withNavigation = true,
  showWorkerImages,
}: {
  flow: BookingFlow;
  withNavigation?: boolean;
  /** Overrides the saved setting (the dashboard preview's unsaved draft). */
  showWorkerImages?: boolean;
}) {
  const {
    catalog,
    form,
    step,
    serviceIds,
    selectedServices,
    selectedWorker,
    workerId,
    automaticWorkerSelection,
    selectedDate,
    dateSelected,
    selectedTime,
    timeSelected,
    availableSlots,
    isLoadingSlots,
    slotsError,
    showWaitlist,
    setShowWaitlist,
    waitlistEnabled,
    locationChosen,
    isLoadingLocation,
    locationError,
    isMutating,
    submitError,
    isDemo,
    hasMultipleLocations,
    goToPreviousStep,
  } = flow;

  const back = (label: string, onClick = goToPreviousStep) =>
    withNavigation && (
      <div className="mb-5">
        <NavigationButton onClick={onClick} icon={<ArrowLeft />} label={label} />
      </div>
    );

  switch (step) {
    case 0:
      return (
        <LocationSelector
          locations={catalog.business.locations}
          selectedSlug={locationChosen ? catalog.business.location.slug : ""}
          isLoading={isLoadingLocation}
          error={locationError}
          onSelect={(slug) => void flow.handleSelectLocation(slug)}
        />
      );

    case 1:
      return (
        <>
          {hasMultipleLocations && back("Promijeni lokaciju")}
          <ServiceSelector
            serviceCategories={catalog.categories}
            handleSelectService={flow.handleSelectService}
            selectedServiceIds={serviceIds}
            bookingMode={catalog.business.multiServiceBookingMode}
            form={form}
            currency={catalog.business.currency}
          />
        </>
      );

    case 2:
      return (
        <>
          {back("Nazad")}
          <WorkerSelector
            selectedServices={selectedServices}
            workerId={workerId}
            handleSelectWorker={flow.handleSelectWorker}
            form={form}
            showWorkerImages={
              showWorkerImages ?? catalog.business.appearance.showWorkerImages
            }
          />
        </>
      );

    case 3: {
      if (!selectedServices.length || (!selectedWorker && !automaticWorkerSelection))
        return null;
      if (showWaitlist) {
        return (
          <>
            <div className="mb-5">
              <NavigationButton
                onClick={() => setShowWaitlist(false)}
                icon={<ArrowLeft />}
                label="Natrag na termine"
              />
            </div>
            <WaitlistPanel
              catalog={catalog}
              serviceIds={selectedServices.map((service) => service.id)}
              serviceNames={selectedServices.map((service) => service.name)}
              workerId={workerId ?? ""}
              workerName={selectedWorker?.name ?? null}
              selectedDate={selectedDate}
              defaults={{
                name: form.getValues("name") ?? "",
                phone: form.getValues("phone") ?? "",
                email: form.getValues("email") ?? "",
              }}
              onClose={() => setShowWaitlist(false)}
            />
          </>
        );
      }
      const noSlots =
        Boolean(dateSelected && selectedDate) &&
        !isLoadingSlots &&
        !slotsError &&
        availableSlots.length === 0;
      return (
        <>
          {back("Nazad")}
          <DateSelector
            selectedDate={selectedDate}
            handleSelectDate={flow.handleSelectDate}
            workerId={workerId}
            form={form}
            bookingHorizonDays={catalog.business.bookingHorizonDays}
          />
          {dateSelected && selectedDate && (
            <div className="mt-10">
              {isLoadingSlots && <p>Učitavanje dostupnih termina…</p>}
              {slotsError && <p className="text-sm text-red-600">{slotsError}</p>}
              {noSlots && !waitlistEnabled && (
                <p>Nema dostupnih termina za odabrani dan.</p>
              )}
              {!isLoadingSlots && availableSlots.length > 0 && (
                <TimeSelector
                  availableSlots={availableSlots}
                  selectedDate={selectedDate}
                  selectedTime={selectedTime}
                  handleSelectTime={flow.handleSelectTime}
                  form={form}
                />
              )}
              {waitlistEnabled && !isLoadingSlots && !slotsError && (
                <WaitlistInvitation empty={noSlots} onOpen={() => setShowWaitlist(true)} />
              )}
            </div>
          )}
        </>
      );
    }

    case 4:
      return (
        <>
          {back("Nazad")}
          <UserFields form={form} />
          {submitError && <p className="mt-3 text-sm text-red-600">{submitError}</p>}
          {isDemo && (
            <p className="mt-3 text-sm opacity-70">
              Ovo je demo prikaz. Rezervacije još nisu aktivne, pa se termin ne
              može potvrditi.
            </p>
          )}
          {withNavigation && timeSelected && (
            <div className="hidden justify-end md:flex">
              <Button type="submit" className="mt-4" disabled={isMutating || isDemo}>
                {!isMutating ? "Potvrdi termin" : <LoaderCircle className="animate-spin" />}
              </Button>
            </div>
          )}
        </>
      );

    default:
      return null;
  }
}

/**
 * The way onto the waiting list. Loud when the day is empty -- that is the
 * moment the client would otherwise close the tab -- and quiet when there are
 * times on offer, so it never competes with booking one of them.
 */
const WaitlistInvitation = ({
  empty,
  onOpen,
}: {
  empty: boolean;
  onOpen: () => void;
}) =>
  empty ? (
    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
          <BellRing className="size-4" />
        </span>
        <div>
          <p className="font-medium">Nema slobodnih termina za ovaj dan</p>
          <p className="mt-1 text-sm opacity-75">
            Prijavite se na listu čekanja i javljamo vam se čim se termin
            oslobodi — obično kad netko otkaže.
          </p>
        </div>
      </div>
      <Button type="button" className="mt-4" onClick={onOpen}>
        Javite mi kad se oslobodi termin
      </Button>
    </div>
  ) : (
    <button
      type="button"
      onClick={onOpen}
      className="mt-5 w-full rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-primary/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
    >
      Ne odgovara vam nijedan termin?{" "}
      <span className="font-medium">Prijavite se na listu čekanja</span>
    </button>
  );

const NavigationButton = ({
  onClick,
  icon,
  label,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) => (
  <Button
    variant="ghost"
    onClick={onClick}
    type="button"
    className="w-fit pl-0 text-xl hover:bg-transparent"
  >
    {icon}
    {label}
  </Button>
);
