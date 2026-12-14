"use client";

import type { CSSProperties } from "react";
import { Form } from "~/components/ui/form";
import { AppointmentSummary } from "./AppointmentFormSummary";
import { BookingStep } from "./booking-step";
import { useBookingFlow } from "./use-booking-flow";
import { usePreviewAppearance } from "./use-preview-appearance";
import type { PublicBookingCatalogDto } from "~/lib/public-booking/contracts";
import {
  bookingFontStack,
  bookingThemeVariables,
} from "~/lib/public-booking/appearance";

type AppointmentFormProps = {
  initialCatalog: PublicBookingCatalogDto;
  requireLocationSelection?: boolean;
  parentOrigin?: string;
  embedded?: boolean;
  /** Widget opened as a fullscreen overlay: fill the screen, centre the card. */
  fullscreen?: boolean;
};

const AppointmentForm = ({
  initialCatalog,
  requireLocationSelection = false,
  parentOrigin,
  embedded = false,
  fullscreen = false,
}: AppointmentFormProps) => {
  const flow = useBookingFlow({
    initialCatalog,
    requireLocationSelection,
    parentOrigin,
  });
  const { catalog, form, step } = flow;

  const previewAppearance = usePreviewAppearance(embedded);
  const appearance = previewAppearance ?? catalog.business.appearance;
  const bookingStyle = {
    ...bookingThemeVariables(appearance),
    backgroundColor: embedded ? "transparent" : appearance.surfaceColor,
    color: appearance.textColor,
    fontFamily: bookingFontStack(appearance.fontFamily),
    ["--booking-surface" as string]: appearance.surfaceColor,
    ["--booking-border" as string]: appearance.borderColor,
    ["--booking-summary" as string]: appearance.summaryColor,
  } as CSSProperties;

  const formEl = (
    <div
      className={`booking-form container mt-0 ${
        appearance.density === "COMPACT" ? "max-w-[1040px]" : "max-w-[1220px]"
      } ${embedded ? "booking-form--embedded h-dvh min-h-0 px-0! md:h-auto md:pt-0" : "min-h-[620px] md:mt-8"}`}
      style={bookingStyle}
    >
      <div
        className={`booking-form__panel bg-card px-4 py-4 md:px-3 ${
          embedded ? "h-full overflow-hidden md:h-auto md:overflow-visible" : ""
        } ${appearance.density === "COMPACT" ? "md:py-6" : "md:py-10"} ${
          // The basket badge hangs 48px above the summary; an iframe would clip it.
          embedded ? "md:pt-16" : ""
        }`}
        style={{
          borderRadius: appearance.cornerRadius,
          boxShadow:
            appearance.cardShadow && !fullscreen
              ? "0 10px 30px rgba(15, 23, 42, 0.09)"
              : "none",
        }}
      >
        <Form {...form}>
          <form
            onSubmit={flow.submit}
            className={embedded ? "h-full md:h-auto" : undefined}
          >
            <section
              className={`appointment-form__inner flex min-h-0 ${embedded ? "h-full md:h-auto" : "h-dvh md:h-auto"} lg:gap-5`}
            >
              <div className="appointment-form__left min-h-0 w-full flex-1 touch-pan-y overflow-y-auto overscroll-y-contain pb-56 md:overflow-visible md:pb-0">
                <BookingStep
                  flow={flow}
                  showWorkerImages={appearance.showWorkerImages}
                />
              </div>

              <AppointmentSummary
                businessName={catalog.business.name}
                location={
                  flow.locationChosen ? catalog.business.location : null
                }
                currency={catalog.business.currency}
                appearance={appearance}
                selectedServices={flow.selectedServices}
                selectedWorker={flow.selectedWorker ?? flow.assignedWorker}
                automaticWorkerSelection={flow.automaticWorkerSelection}
                selectedDate={flow.selectedDate}
                selectedTime={flow.selectedTime}
                step={step}
                isMutating={flow.isMutating}
                bookingDisabled={flow.isDemo}
                goToNextStep={flow.canGoNext ? flow.goToNextStep : undefined}
                handleRemoveService={flow.handleRemoveService}
              />
            </section>
          </form>
        </Form>
      </div>
    </div>
  );

  if (!fullscreen) return formEl;
  return (
    <div
      className="md:flex md:min-h-dvh md:items-center md:py-8"
      style={{ backgroundColor: appearance.surfaceColor }}
    >
      {formEl}
    </div>
  );
};

export default AppointmentForm;
