"use client";

import { format } from "date-fns";
import { hr } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";
import {
  ArrowRight,
  LoaderCircle,
  ShoppingBasket,
  Trash2,
  UsersRound,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import type {
  PublicBookingAppearanceDto,
  PublicBookingLocationDto,
  PublicBookingServiceDto,
  PublicBookingWorkerDto,
} from "~/lib/public-booking/contracts";
import type { AppointmentTimeSlot } from "~/lib/form-schemas/appointment-form-schema";

type AppointmentSummaryProps = {
  businessName: string;
  location: PublicBookingLocationDto | null;
  currency: string;
  appearance: PublicBookingAppearanceDto;
  selectedServices: PublicBookingServiceDto[];
  selectedWorker?: PublicBookingWorkerDto | null;
  automaticWorkerSelection?: boolean;
  selectedDate?: Date;
  selectedTime: AppointmentTimeSlot | null;
  step: number;
  isMutating: boolean;
  /** Demo business: the flow is explorable but cannot be confirmed. */
  bookingDisabled?: boolean;
  goToNextStep?: () => void;
  handleRemoveService?: (serviceId: number) => void;
};

export const AppointmentSummary = ({
  businessName,
  location,
  currency,
  appearance,
  selectedServices,
  selectedWorker,
  automaticWorkerSelection = false,
  selectedDate,
  selectedTime,
  step,
  isMutating,
  bookingDisabled = false,
  goToNextStep,
  handleRemoveService,
}: AppointmentSummaryProps) => {
  const formatter = new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const locationDetails = [location?.address, location?.city]
    .filter(Boolean)
    .join(", ");
  const selectedTimeLabel = selectedTime
    ? formatInTimeZone(
        selectedTime.start,
        selectedTime.timeZone ?? "Europe/Zagreb",
        "HH:mm",
      )
    : null;
  const baseTotalPrice = selectedServices.reduce(
    (total, service) =>
      total +
      (selectedWorker
        ? (service.workers.find((worker) => worker.id === selectedWorker.id)
            ?.customPrice ?? service.price)
        : service.price),
    0,
  );
  const totalPrice = selectedTime?.totalPrice ?? baseTotalPrice;
  const baseDuration = selectedServices.reduce(
    (total, service) =>
      total +
      (selectedWorker
        ? (service.workers.find((worker) => worker.id === selectedWorker.id)
            ?.customDuration ?? service.duration)
        : service.duration),
    0,
  );
  const durationLabel = `${selectedTime?.totalServiceMinutes ?? baseDuration} min`;
  const visitDurationLabel = selectedTime?.totalWaitMinutes
    ? `${Math.round((selectedTime.end.getTime() - selectedTime.start.getTime()) / 60_000)} min ukupno (${selectedTime.totalWaitMinutes} min čekanja)`
    : durationLabel;
  const mobileHint =
    step === 0
      ? "Odaberite lokaciju"
      : step === 1
        ? "Odaberite uslugu"
        : step === 2
          ? "Odaberite djelatnika"
          : step === 3
            ? "Odaberite datum i vrijeme"
            : "Provjerite podatke i potvrdite";

  return (
    <>
      <aside
        className="appointment-form__bottom appointment-form__summary fixed inset-x-0 bottom-0 z-50 border-t px-4 pt-3 shadow-[0_-12px_32px_rgba(15,23,42,0.14)] md:hidden"
        style={{
          background: appearance.summaryColor,
          borderColor: appearance.borderColor,
          borderTopLeftRadius: Math.max(10, appearance.cornerRadius),
          borderTopRightRadius: Math.max(10, appearance.cornerRadius),
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
        }}
        aria-label="Sažetak rezervacije"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium opacity-65">
              {businessName}
            </p>
            <p className="truncate text-sm font-semibold">
              {location?.name ?? "Lokacija nije odabrana"}
            </p>
            {appearance.showLocationContact && locationDetails && (
              <p className="mt-0.5 truncate text-[11px] opacity-60">
                {locationDetails}
              </p>
            )}
          </div>
          {selectedServices.length > 0 && (
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="text-right">
                <p className="max-w-36 truncate text-sm font-semibold">
                  {selectedServices.length === 1
                    ? selectedServices[0]!.name
                    : `${selectedServices.length} usluge`}
                </p>
                <p className="text-xs opacity-65">
                  {formatter.format(totalPrice)} · {visitDurationLabel}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                aria-label="Ukloni uslugu"
                onClick={() =>
                  selectedServices[0] && handleRemoveService?.(selectedServices[0].id)
                }
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          )}
        </div>

        {Boolean(
          selectedWorker ?? selectedTimeLabel ?? automaticWorkerSelection,
        ) && (
          <div className="mt-2 flex min-w-0 items-center gap-2 border-t border-white/60 pt-2 text-xs">
            {selectedWorker && (
              <div className="flex min-w-0 items-center gap-1.5">
                <Avatar className="size-6">
                  {appearance.showWorkerImages && (
                    <AvatarImage
                      src={selectedWorker.image ?? undefined}
                      alt={`Avatar od ${selectedWorker.name}`}
                    />
                  )}
                  <AvatarFallback className="text-[9px]">
                    {selectedWorker.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-28 truncate font-medium">
                  {selectedWorker.name}
                </span>
              </div>
            )}
            {!selectedWorker && automaticWorkerSelection && (
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="flex size-6 items-center justify-center rounded-full bg-white/60">
                  <UsersRound className="size-3.5" />
                </span>
                <span className="max-w-36 truncate font-medium">
                  Bilo koji djelatnik
                </span>
              </div>
            )}
            {selectedDate && selectedTimeLabel && (
              <span className="ml-auto shrink-0 font-semibold">
                {format(selectedDate, "d. MMM", { locale: hr })} ·{" "}
                {selectedTimeLabel}
              </span>
            )}
          </div>
        )}

        <div className="mt-2">
          {step === 4 && selectedTime ? (
            <Button
              type="submit"
              className="h-11 w-full"
              disabled={isMutating || bookingDisabled}
            >
              {isMutating ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                "Potvrdi termin"
              )}
            </Button>
          ) : goToNextStep ? (
            <Button
              type="button"
              onClick={goToNextStep}
              className="h-11 w-full"
            >
              {step === 3 ? "Nastavi na podatke" : "Sljedeći korak"}
              <ArrowRight />
            </Button>
          ) : (
            <p className="py-1 text-center text-xs font-medium opacity-65">
              {mobileHint}
            </p>
          )}
        </div>
      </aside>

      <aside className="appointment-form__right appointment-form__summary hidden min-w-[350px] max-w-[350px] md:block">
        <div
          className="appointment-form__summary__inner relative pb-2 pt-12"
          style={{
            background: appearance.summaryColor,
            borderTopRightRadius: Math.max(4, appearance.cornerRadius - 4),
            borderTopLeftRadius: Math.max(4, appearance.cornerRadius - 4),
          }}
        >
          <div className="absolute -top-12 left-1/2 flex h-20 w-20 -translate-x-1/2 transform items-center justify-center rounded-2xl bg-white shadow-lg">
            <ShoppingBasket size={55} strokeWidth={1} />
          </div>
          <div className="appointment-form__summary__item">
            <h3 className="mb-1 text-center text-lg font-bold">
              {businessName}
            </h3>
            <p className="text-center text-sm font-semibold">
              {location?.name ?? "Lokacija nije odabrana"}
            </p>
            {appearance.showLocationContact && locationDetails && (
              <p className="mt-1 px-5 text-center text-xs opacity-70">
                {locationDetails}
              </p>
            )}
            {appearance.showLocationContact && location?.contactPhone && (
              <a
                className="mt-1 block text-center text-xs opacity-70 hover:underline"
                href={`tel:${location.contactPhone}`}
              >
                {location.contactPhone}
              </a>
            )}
            <div className="mt-4 space-y-2">
              {(selectedWorker ?? automaticWorkerSelection) && (
                <div className="border-y-2 border-white px-6 py-3">
                  <h3 className="mb-2 font-medium">Djelatnik</h3>
                  {selectedWorker ? (
                    <div className="flex items-center gap-2">
                      <Avatar>
                        {appearance.showWorkerImages && (
                          <AvatarImage
                            src={selectedWorker.image ?? undefined}
                            alt={`Avatar od ${selectedWorker.name}`}
                          />
                        )}
                        <AvatarFallback>
                          {selectedWorker.name[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h4 className="text-md tracking-normal">
                          {selectedWorker.name}
                        </h4>
                        {automaticWorkerSelection && (
                          <p className="text-xs opacity-65">
                            Automatski odabran za ovaj termin
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="flex size-10 items-center justify-center rounded-full bg-white/60">
                        <UsersRound className="size-5" />
                      </span>
                      <div>
                        <h4 className="text-md tracking-normal">
                          Bilo koji djelatnik
                        </h4>
                        <p className="text-xs opacity-65">
                          Dodijelit ćemo djelatnika nakon odabira vremena
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {selectedServices.length > 0 ? (
                <div className="border-b border-white px-6 py-3">
                  <h3 className="mb-1 font-medium">Odabrane usluge</h3>
                  <div className="space-y-2">
                    {selectedServices.map((service, index) => (
                      <div key={service.id} className="flex items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm tracking-normal">
                            {index + 1}. {service.name}
                          </h4>
                          {selectedTime?.segments[index] && (
                            <p className="text-xs opacity-65">
                              {service.workers.find(
                                (worker) =>
                                  worker.id ===
                                  selectedTime.segments[index]?.workerId,
                              )?.name ?? "Djelatnik"}
                              {" · "}
                              {formatInTimeZone(
                                selectedTime.segments[index].start,
                                selectedTime.timeZone ?? "Europe/Zagreb",
                                "HH:mm",
                              )}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-sm">
                            {formatter.format(
                              selectedTime?.segments[index]?.price ?? service.price,
                            )}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            className="p-2"
                            onClick={() => handleRemoveService?.(service.id)}
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {step < 2 && goToNextStep && (
                    <div className="px-6">
                      <Button
                        type="button"
                        onClick={goToNextStep}
                        className="my-2 w-full"
                      >
                        Sljedeći korak <ArrowRight />
                      </Button>
                    </div>
                  )}
                  {selectedTime && selectedDate && goToNextStep && (
                    <Button
                      type="button"
                      onClick={goToNextStep}
                      className="my-2 w-full"
                    >
                      Rezerviraj <ArrowRight />
                    </Button>
                  )}
                </div>
              ) : (
                <div className="border-b border-white px-6 py-3">
                  <h4 className="text-md text-lg font-semibold tracking-normal opacity-60">
                    Usluga nije odabrana
                  </h4>
                </div>
              )}

              {selectedServices.length > 0 && (
                <div className="space-y-4 px-6 py-3">
                  <div className="flex items-center justify-between font-bold">
                    <h4 className="text-md tracking-normal">Ukupna cijena</h4>
                    <span className="text-lg tracking-normal">
                      {formatter.format(totalPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <h4 className="text-md tracking-normal">Trajanje</h4>
                    <span className="text-md tracking-normal">
                      {visitDurationLabel}
                    </span>
                  </div>
                </div>
              )}

              {selectedDate && (
                <div className="px-6 pt-3">
                  <h4 className="font-semibold tracking-normal">
                    {format(selectedDate, "dd MMM yyyy", { locale: hr })}
                  </h4>
                </div>
              )}

              {selectedTime && (
                <div className="px-6 pb-2">
                  <h4 className="text-sm font-semibold tracking-normal">
                    {selectedTimeLabel} -{" "}
                    {formatInTimeZone(
                      selectedTime.end,
                      selectedTime.timeZone ?? "Europe/Zagreb",
                      "HH:mm",
                    )}
                  </h4>
                </div>
              )}
            </div>
          </div>
          <div className="wave-pattern" />
        </div>
      </aside>
    </>
  );
};
