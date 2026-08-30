"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { format, isValid, parseISO } from "date-fns";
import { ArrowLeft, BellRing, LoaderCircle } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Form } from "~/components/ui/form";
import ServiceSelector from "./service-selector";
import WorkerSelector from "./worker-selector";
import DateSelector from "./date-selector";
import TimeSelector from "./time-selector";
import { UserFields } from "./user-info-inputs";
import { AppointmentSummary } from "./AppointmentFormSummary";
import { LocationSelector } from "./location-selector";
import { WaitlistPanel } from "./waitlist-panel";

import {
  ANY_WORKER_VALUE,
  type PublicAvailabilitySlotDto,
  type PublicBookingCatalogDto,
} from "~/lib/public-booking/contracts";
import {
  bookingFontStack,
  hexToHslChannels,
  readableForeground,
} from "~/lib/public-booking/appearance";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import {
  appointmentFormSchema,
  type AppointmentTimeSlot,
} from "~/lib/form-schemas/appointment-form-schema";

type AppointmentFormProps = {
  initialCatalog: PublicBookingCatalogDto;
  requireLocationSelection?: boolean;
  parentOrigin?: string;
  embedded?: boolean;
};

function parseSelectedTime(value: string | null): AppointmentTimeSlot | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as {
      start?: unknown;
      end?: unknown;
      timeZone?: unknown;
      workerId?: unknown;
      recommended?: unknown;
      totalPrice?: unknown;
      totalServiceMinutes?: unknown;
      totalWaitMinutes?: unknown;
      segments?: Array<{
        serviceId?: unknown;
        workerId?: unknown;
        start?: unknown;
        end?: unknown;
        duration?: unknown;
        price?: unknown;
      }>;
    };
    const start = new Date(String(parsed.start));
    const end = new Date(String(parsed.end));
    const assignedWorkerId = Number(parsed.workerId);
    const segments = (parsed.segments ?? []).map((segment) => ({
      serviceId: Number(segment.serviceId),
      workerId: Number(segment.workerId),
      start: new Date(String(segment.start)),
      end: new Date(String(segment.end)),
      duration: Number(segment.duration),
      price: Number(segment.price),
    }));
    return isValid(start) &&
      isValid(end) &&
      start < end &&
      Number.isInteger(assignedWorkerId) &&
      assignedWorkerId > 0
      && segments.length > 0
      && segments.every(
        (segment) =>
          Number.isInteger(segment.serviceId) &&
          Number.isInteger(segment.workerId) &&
          isValid(segment.start) &&
          isValid(segment.end) &&
          segment.start < segment.end,
      )
      ? {
          start,
          end,
          workerId: assignedWorkerId,
          timeZone:
            typeof parsed.timeZone === "string" ? parsed.timeZone : undefined,
          recommended:
            typeof parsed.recommended === "boolean"
              ? parsed.recommended
              : undefined,
          totalPrice: Number(parsed.totalPrice),
          totalServiceMinutes: Number(parsed.totalServiceMinutes),
          totalWaitMinutes: Number(parsed.totalWaitMinutes),
          segments,
        }
      : null;
  } catch {
    return null;
  }
}

const AppointmentForm = ({
  initialCatalog,
  requireLocationSelection = false,
  parentOrigin,
  embedded = false,
}: AppointmentFormProps) => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [catalog, setCatalog] = useState(initialCatalog);
  const [locationChosen, setLocationChosen] = useState(
    !requireLocationSelection,
  );
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const serviceIdsParam =
    searchParams.get("serviceIds") ?? searchParams.get("serviceId") ?? "";
  const serviceIds = useMemo(
    () => serviceIdsParam.split(",").filter(Boolean),
    [serviceIdsParam],
  );
  const workerId = searchParams.get("workerId");
  const dateSelected = searchParams.get("date");
  const timeSelected = searchParams.get("time");
  const stepParam = searchParams.get("step");
  const businessSlug = catalog.business.slug;
  const locationSlug = catalog.business.location.slug;
  const serviceCategories = catalog.categories;
  const bookingHorizonDays = catalog.business.bookingHorizonDays;
  // The business is on a free demo plan. The whole flow stays explorable so an
  // owner can see and show it; only the final confirmation is withheld, and the
  // API refuses the booking regardless of what this flag says.
  const isDemo = catalog.business.demoMode;
  const hasMultipleLocations = catalog.business.locations.length > 1;

  const parsedDate = dateSelected ? parseISO(dateSelected) : undefined;
  const parsedSelectedDate =
    parsedDate && isValid(parsedDate) ? parsedDate : undefined;
  const dateFNSSelectedTime = parseSelectedTime(timeSelected);
  const automaticWorkerSelection = workerId === ANY_WORKER_VALUE;

  const initialStep = stepParam === null ? Number.NaN : Number(stepParam);
  const minimumInitialStep = hasMultipleLocations ? 0 : 1;
  const [step, setStep] = useState<number>(
    requireLocationSelection
      ? 0
      : Number.isInteger(initialStep) &&
          initialStep >= minimumInitialStep &&
          initialStep <= 4
        ? initialStep
        : 1,
  );

  const form = useForm<z.infer<typeof appointmentFormSchema>>({
    resolver: zodResolver(appointmentFormSchema),
    defaultValues: {
      phone: "",
      name: "",
      email: "",
      serviceIds,
      workerId: workerId ?? "",
      date: parsedSelectedDate,
      time: dateFNSSelectedTime ?? undefined,
    },
  });

  const selectedServices = useMemo(
    () => {
      const services = serviceCategories.flatMap((category) => category.services);
      return serviceIds
        .map((id) => services.find((service) => service.id.toString() === id))
        .filter((service): service is NonNullable<typeof service> => Boolean(service));
    },
    [serviceCategories, serviceIds],
  );

  const selectedWorker = useMemo(
    () => {
      const first = selectedServices[0];
      const worker = first?.workers.find((entry) => entry.id.toString() === workerId);
      return worker &&
        selectedServices.every((service) =>
          service.workers.some((entry) => entry.id === worker.id),
        )
        ? worker
        : null;
    },
    [selectedServices, workerId],
  );

  const assignedWorker = useMemo(() => {
    const firstWorkerId = dateFNSSelectedTime?.segments[0]?.workerId;
    return selectedServices
      .flatMap((service) => service.workers)
      .find((worker) => worker.id === firstWorkerId) ?? null;
  }, [selectedServices, dateFNSSelectedTime]);

  const [availableSlots, setAvailableSlots] = useState<AppointmentTimeSlot[]>(
    [],
  );
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [slotsRefresh, setSlotsRefresh] = useState(0);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const waitlistEnabled = catalog.business.waitlist.enabled;

  useEffect(() => {
    if (!workerId || selectedServices.length === 0 || !parsedSelectedDate) {
      setAvailableSlots([]);
      return;
    }

    const controller = new AbortController();
    const loadSlots = async () => {
      setIsLoadingSlots(true);
      setSlotsError(null);
      try {
        const params = new URLSearchParams({
          serviceIds: selectedServices.map((service) => service.id).join(","),
          date: format(parsedSelectedDate, "yyyy-MM-dd"),
          locationSlug,
        });
        if (!automaticWorkerSelection) params.set("workerId", workerId);
        const response = await fetch(
          `/api/v1/public/businesses/${encodeURIComponent(businessSlug)}/availability?${params}`,
          {
            signal: controller.signal,
          },
        );
        const body = (await response.json()) as {
          slots?: PublicAvailabilitySlotDto[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(body.error ?? "Dostupni termini se ne mogu učitati.");

        const slots = (body.slots ?? []).map((slot) => ({
          start: new Date(slot.startTime),
          end: new Date(slot.endTime),
          timeZone: slot.timeZone,
          workerId: slot.workerId,
          recommended: slot.recommended,
          totalPrice: slot.totalPrice,
          totalServiceMinutes: slot.totalServiceMinutes,
          totalWaitMinutes: slot.totalWaitMinutes,
          segments: slot.segments.map((segment) => ({
            serviceId: segment.serviceId,
            workerId: segment.workerId,
            start: new Date(segment.startTime),
            end: new Date(segment.endTime),
            duration: segment.duration,
            price: segment.price,
          })),
        }));
        setAvailableSlots(slots);

        if (
          dateFNSSelectedTime &&
          !slots.some(
            (slot) =>
              slot.start.getTime() === dateFNSSelectedTime.start.getTime() &&
              slot.end.getTime() === dateFNSSelectedTime.end.getTime() &&
              JSON.stringify(slot.segments) ===
                JSON.stringify(dateFNSSelectedTime.segments),
          )
        ) {
          form.setValue("time", undefined as never);
          const urlParams = new URLSearchParams(window.location.search);
          urlParams.delete("time");
          window.history.replaceState({}, "", `?${urlParams.toString()}`);
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setAvailableSlots([]);
          setSlotsError(
            loadError instanceof Error
              ? loadError.message
              : "Dostupni termini se ne mogu učitati.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingSlots(false);
      }
    };

    void loadSlots();
    return () => controller.abort();
    // The selected time is deliberately excluded; choosing a slot must not refetch it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    businessSlug,
    locationSlug,
    workerId,
    serviceIdsParam,
    dateSelected,
    slotsRefresh,
    automaticWorkerSelection,
  ]);

  const updateUrlAndStep = (newStep: number, params: URLSearchParams) => {
    params.set("step", newStep.toString());
    history.pushState({}, "", `?${params.toString()}`);
    setStep(newStep);
  };

  const clearBookingSelection = (params: URLSearchParams) => {
    ["serviceId", "serviceIds", "workerId", "date", "time"].forEach((key) =>
      params.delete(key),
    );
    form.setValue("serviceIds", []);
    form.setValue("workerId", "");
    form.setValue("date", undefined as never);
    form.setValue("time", undefined as never);
    setAvailableSlots([]);
    setSubmitError(null);
    idempotencyKey.current = null;
  };

  const handleSelectLocation = async (nextLocationSlug: string) => {
    setIsLoadingLocation(true);
    setLocationError(null);
    try {
      const params = new URLSearchParams({
        locationSlug: nextLocationSlug,
      });
      const response = await fetch(
        `/api/v1/public/businesses/${encodeURIComponent(businessSlug)}/booking-catalog?${params}`,
      );
      const body = (await response.json()) as PublicBookingCatalogDto & {
        error?: string;
      };
      if (!response.ok || body.version !== "v1") {
        throw new Error(body.error ?? "Lokaciju nije moguće učitati.");
      }
      const urlParams = new URLSearchParams(window.location.search);
      const changed = nextLocationSlug !== locationSlug;
      urlParams.set("locationSlug", nextLocationSlug);
      if (changed || !locationChosen) clearBookingSelection(urlParams);
      setCatalog(body);
      setLocationChosen(true);
      updateUrlAndStep(1, urlParams);
    } catch (error) {
      setLocationError(
        error instanceof Error
          ? error.message
          : "Lokaciju nije moguće učitati.",
      );
    } finally {
      setIsLoadingLocation(false);
    }
  };

  const goToPreviousStep = () => {
    const currentStep = step;
    const newStep = step - 1;
    const params = new URLSearchParams(searchParams);

    if (currentStep === 1 && hasMultipleLocations) {
      updateUrlAndStep(0, params);
      return;
    }

    if (currentStep === 3 && newStep === 2) {
      params.delete("date");
      params.delete("workerId");
    }

    if ((currentStep === 4 && newStep === 3) || newStep === 2) {
      params.delete("time");
      params.delete("date");
    }

    updateUrlAndStep(newStep, params);
  };

  const goToNextStep = () => {
    const newStep = step + 1;

    const params = new URLSearchParams(searchParams);
    updateUrlAndStep(newStep, params);
  };

  const handleSelectService = (serviceId: string) => {
    const params = new URLSearchParams(searchParams);
    const selected = serviceIds.includes(serviceId);
    const next =
      catalog.business.multiServiceBookingMode === "SINGLE_SERVICE"
        ? [serviceId]
        : selected
          ? serviceIds.filter((value) => value !== serviceId)
          : [...serviceIds, serviceId];
    if (next.length) params.set("serviceIds", next.join(","));
    else params.delete("serviceIds");
    params.delete("serviceId");
    params.delete("workerId");
    params.delete("date");
    params.delete("time");
    form.setValue("serviceIds", next);
    form.setValue("workerId", "");
    form.setValue("date", undefined as never);
    form.setValue("time", undefined as never);
    params.set("step", "1");
    window.history.pushState({}, "", `?${params.toString()}`);
    setStep(1);
  };

  const handleRemoveService = (serviceId: number) => {
    const params = new URLSearchParams(searchParams);
    const next = serviceIds.filter((value) => value !== serviceId.toString());
    if (next.length) params.set("serviceIds", next.join(","));
    else params.delete("serviceIds");
    params.delete("serviceId");
    params.delete("workerId");
    params.delete("date");
    params.delete("time");
    form.setValue("serviceIds", next);
    form.setValue("workerId", "");
    form.setValue("date", undefined as never);
    form.setValue("time", undefined as never);
    window.history.pushState({}, "", `?${params.toString()}`);
    setStep(1);
  };

  const handleSelectWorker = (workerId: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("workerId", workerId);
    updateUrlAndStep(3, params);
  };

  const handleSelectDate = (date: Date | undefined) => {
    const params = new URLSearchParams(searchParams);
    params.set("date", date ? date.toISOString() : "");
    params.delete("time");
    form.setValue("time", undefined as never);
    history.pushState({}, "", `?${params.toString()}`);
  };

  const handleSelectTime = (time: AppointmentTimeSlot | null) => {
    const params = new URLSearchParams(searchParams);
    params.set("time", time ? JSON.stringify(time) : "");
    history.pushState({}, "", `?${params.toString()}`);
  };

  const onSubmit = async (values: z.infer<typeof appointmentFormSchema>) => {
    setIsMutating(true);
    setSubmitError(null);
    idempotencyKey.current ??= crypto.randomUUID();
    const currentIdempotencyKey = idempotencyKey.current;
    try {
      if (
        values.workerId !== ANY_WORKER_VALUE &&
        values.time.segments.some(
          (segment) => segment.workerId !== Number(values.workerId),
        )
      ) {
        throw new Error(
          "Odabrani termin više ne pripada odabranom djelatniku.",
        );
      }
      const response = await fetch(
        `/api/v1/public/businesses/${encodeURIComponent(businessSlug)}/appointments?locationSlug=${encodeURIComponent(locationSlug)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": currentIdempotencyKey,
          },
          body: JSON.stringify({
            serviceIds: values.serviceIds.map(Number),
            ...(values.workerId === ANY_WORKER_VALUE
              ? {}
              : { workerId: Number(values.workerId) }),
            startTime: values.time.start,
            segments: values.time.segments.map((segment) => ({
              serviceId: segment.serviceId,
              workerId: segment.workerId,
              startTime: segment.start,
              endTime: segment.end,
            })),
            name: values.name,
            phone: values.phone,
            email: values.email,
            description: values.description,
          }),
        },
      );
      const result = (await response.json()) as {
        confirmationToken?: string;
        confirmationUrl?: string;
        error?: string;
      };
      if (!response.ok || !result.confirmationToken) {
        throw new Error(result.error ?? "Rezervaciju nije moguće spremiti.");
      }

      const confirmationUrl = new URL("/confirmation", window.location.origin);
      confirmationUrl.searchParams.set("token", result.confirmationToken);
      if (parentOrigin) {
        confirmationUrl.searchParams.set("parentOrigin", parentOrigin);
      }

      if (parentOrigin && window.parent !== window) {
        window.parent.postMessage(
          {
            type: "booking:success",
            version: 1,
            confirmationToken: result.confirmationToken,
            confirmationUrl: confirmationUrl.toString(),
          },
          parentOrigin,
        );
      }
      idempotencyKey.current = null;
      router.push(`${confirmationUrl.pathname}${confirmationUrl.search}`);
    } catch (submitFailure) {
      setSubmitError(
        submitFailure instanceof Error
          ? submitFailure.message
          : "Rezervaciju nije moguće spremiti.",
      );
      setStep(3);
      form.setValue("time", undefined as never);
      const params = new URLSearchParams(window.location.search);
      params.set("step", "3");
      params.delete("time");
      window.history.replaceState({}, "", `?${params.toString()}`);
      setSlotsRefresh((current) => current + 1);
    } finally {
      setIsMutating(false);
    }
  };

  const renderStepContent = () => {
    switch (step) {
      case 0:
        return (
          <LocationSelector
            locations={catalog.business.locations}
            selectedSlug={locationChosen ? locationSlug : ""}
            isLoading={isLoadingLocation}
            error={locationError}
            onSelect={(slug) => void handleSelectLocation(slug)}
          />
        );

      case 1:
        return (
          <>
            {hasMultipleLocations && (
              <div className="mb-5">
                <NavigationButton
                  onClick={goToPreviousStep}
                  icon={<ArrowLeft />}
                  label="Promijeni lokaciju"
                />
              </div>
            )}
            <ServiceSelector
              serviceCategories={serviceCategories}
              handleSelectService={handleSelectService}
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
            <div className="mb-5">
              <NavigationButton
                onClick={goToPreviousStep}
                icon={<ArrowLeft />}
                label="Nazad"
              />
            </div>
            <WorkerSelector
              selectedServices={selectedServices}
              workerId={workerId}
              handleSelectWorker={handleSelectWorker}
              form={form}
              showWorkerImages={catalog.business.appearance.showWorkerImages}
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
                selectedDate={parsedSelectedDate}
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
          Boolean(dateSelected && parsedSelectedDate) &&
          !isLoadingSlots &&
          !slotsError &&
          availableSlots.length === 0;
        return (
          <>
            <div className="mb-5 flex justify-between gap-2">
              <NavigationButton
                onClick={goToPreviousStep}
                icon={<ArrowLeft />}
                label="Nazad"
              />
            </div>
            <DateSelector
              selectedDate={parsedSelectedDate}
              handleSelectDate={handleSelectDate}
              workerId={workerId}
              form={form}
              bookingHorizonDays={bookingHorizonDays}
            />
            {dateSelected && parsedSelectedDate && (
              <div className="mt-10">
                {isLoadingSlots && <p>Učitavanje dostupnih termina…</p>}
                {slotsError && (
                  <p className="text-sm text-red-600">{slotsError}</p>
                )}
                {noSlots && !waitlistEnabled && (
                  <p>Nema dostupnih termina za odabrani dan.</p>
                )}
                {!isLoadingSlots && availableSlots.length > 0 && (
                  <TimeSelector
                    availableSlots={availableSlots}
                    selectedDate={parsedSelectedDate}
                    selectedTime={dateFNSSelectedTime}
                    handleSelectTime={handleSelectTime}
                    form={form}
                  />
                )}
                {waitlistEnabled && !isLoadingSlots && !slotsError && (
                  <WaitlistInvitation
                    empty={noSlots}
                    onOpen={() => setShowWaitlist(true)}
                  />
                )}
              </div>
            )}
          </>
        );
      }

      case 4:
        return (
          <>
            <div className="mt-4 flex gap-2">
              <NavigationButton
                onClick={goToPreviousStep}
                icon={<ArrowLeft />}
                label="Nazad"
              />
            </div>

            <UserFields form={form} />
            {submitError && (
              <p className="mt-3 text-sm text-red-600">{submitError}</p>
            )}
            {isDemo && (
              <p className="mt-3 text-sm opacity-70">
                Ovo je demo prikaz. Rezervacije još nisu aktivne, pa se termin
                ne može potvrditi.
              </p>
            )}
            {timeSelected && (
              <div className="hidden justify-end md:flex">
                <Button
                  type="submit"
                  className="mt-4"
                  disabled={isMutating || isDemo}
                >
                  {!isMutating ? (
                    "Potvrdi termin"
                  ) : (
                    <LoaderCircle className="animate-spin" />
                  )}
                </Button>
              </div>
            )}
          </>
        );

      default:
        return null;
    }
  };

  const appearance = catalog.business.appearance;
  const primaryForeground = readableForeground(appearance.primaryColor);
  const bookingStyle = {
    backgroundColor: embedded ? "transparent" : appearance.surfaceColor,
    color: appearance.textColor,
    fontFamily: bookingFontStack(appearance.fontFamily),
    ["--primary" as string]: hexToHslChannels(appearance.primaryColor),
    ["--primary-foreground" as string]: hexToHslChannels(primaryForeground),
    ["--background" as string]: hexToHslChannels(appearance.surfaceColor),
    ["--foreground" as string]: hexToHslChannels(appearance.textColor),
    ["--card" as string]: hexToHslChannels(appearance.surfaceColor),
    ["--card-foreground" as string]: hexToHslChannels(appearance.textColor),
    ["--popover" as string]: hexToHslChannels(appearance.surfaceColor),
    ["--popover-foreground" as string]: hexToHslChannels(appearance.textColor),
    ["--border" as string]: hexToHslChannels(appearance.borderColor),
    ["--input" as string]: hexToHslChannels(appearance.borderColor),
    ["--ring" as string]: hexToHslChannels(appearance.primaryColor),
    ["--booking-surface" as string]: appearance.surfaceColor,
    ["--booking-border" as string]: appearance.borderColor,
    ["--booking-summary" as string]: appearance.summaryColor,
    ["--radius" as string]: `${appearance.cornerRadius}px`,
  } as CSSProperties;

  return (
    <div
      className={`booking-form container mt-0 ${
        appearance.density === "COMPACT" ? "max-w-[1040px]" : "max-w-[1220px]"
      } ${embedded ? "booking-form--embedded h-dvh min-h-0 !px-0 md:h-auto md:min-h-[620px] md:pt-0" : "min-h-[620px] md:mt-8"}`}
      style={bookingStyle}
    >
      <div
        className={`booking-form__panel bg-card px-4 py-4 md:px-3 ${
          embedded ? "h-full overflow-hidden md:h-auto md:overflow-visible" : ""
        } ${appearance.density === "COMPACT" ? "md:py-6" : "md:py-10"}`}
        style={{
          borderRadius: appearance.cornerRadius,
          boxShadow: appearance.cardShadow
            ? "0 10px 30px rgba(15, 23, 42, 0.09)"
            : "none",
        }}
      >
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className={embedded ? "h-full md:h-auto" : undefined}
          >
            <section
              className={`appointment-form__inner flex min-h-0 ${embedded ? "h-full md:h-auto" : "h-dvh md:h-auto"} lg:gap-5`}
            >
              <div className="appointment-form__left min-h-0 w-full flex-1 touch-pan-y overflow-y-auto overscroll-y-contain pb-56 md:overflow-visible md:pb-0">
                {renderStepContent()}
              </div>

              <AppointmentSummary
                businessName={catalog.business.name}
                location={locationChosen ? catalog.business.location : null}
                currency={catalog.business.currency}
                appearance={appearance}
                selectedServices={selectedServices}
                selectedWorker={selectedWorker ?? assignedWorker}
                automaticWorkerSelection={automaticWorkerSelection}
                selectedDate={parsedSelectedDate}
                selectedTime={dateFNSSelectedTime}
                step={step}
                isMutating={isMutating}
                bookingDisabled={isDemo}
                goToNextStep={
                  step === 1 && selectedServices.length > 0
                    ? goToNextStep
                    : step === 3 && timeSelected && dateSelected
                      ? goToNextStep
                      : undefined
                }
                handleRemoveService={handleRemoveService}
              />
            </section>
          </form>
        </Form>
      </div>
    </div>
  );
};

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
      className="mt-5 w-full rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      Ne odgovara vam nijedan termin?{" "}
      <span className="font-medium">Prijavite se na listu čekanja</span>
    </button>
  );

const NavigationButton = ({
  onClick,
  icon,
  label,
  position = "left",
  disabled = false,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  position?: "left" | "right";
  disabled?: boolean;
}) => (
  <Button
    variant="ghost"
    onClick={onClick}
    type="button"
    disabled={disabled}
    className="w-fit pl-0 text-xl hover:bg-transparent"
  >
    {position === "left" && icon}
    {label}
    {position === "right" && icon}
  </Button>
);

export default AppointmentForm;
