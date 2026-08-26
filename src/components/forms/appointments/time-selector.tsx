"use client";

import { format } from "date-fns";
import { hr } from "date-fns/locale";
import { formatInTimeZone } from "date-fns-tz";
import { Clock3 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "~/components/ui/form";
import type {
  appointmentFormSchema,
  AppointmentTimeSlot,
} from "~/lib/form-schemas/appointment-form-schema";

const TimeSelector = ({
  availableSlots,
  selectedDate,
  selectedTime,
  handleSelectTime,
  form,
}: {
  availableSlots: AppointmentTimeSlot[];
  selectedDate?: Date;
  selectedTime: AppointmentTimeSlot | null;
  handleSelectTime: (time: AppointmentTimeSlot) => void;
  form: UseFormReturn<z.infer<typeof appointmentFormSchema>>;
}) => {
  const recommendedSlots = useMemo(
    () => availableSlots.filter((slot) => slot.recommended),
    [availableSlots],
  );
  const hasRecommendationView =
    recommendedSlots.length > 0 &&
    recommendedSlots.length < availableSlots.length;
  const [showAllSlots, setShowAllSlots] = useState(false);
  const selectedDay = selectedDate?.getTime();
  const visibleSlots =
    hasRecommendationView && !showAllSlots ? recommendedSlots : availableSlots;
  const groupedSlots = visibleSlots.reduce<
    Array<{ hour: string; slots: AppointmentTimeSlot[] }>
  >((groups, slot) => {
    const hour = formatInTimeZone(
      slot.start,
      slot.timeZone ?? "Europe/Zagreb",
      "HH",
    );
    const currentGroup = groups[groups.length - 1];
    if (currentGroup?.hour === hour) currentGroup.slots.push(slot);
    else groups.push({ hour, slots: [slot] });
    return groups;
  }, []);
  const [requestedHour, setRequestedHour] = useState("");
  const selectedGroup = groupedSlots.find((group) =>
    group.slots.some(
      (slot) =>
        slot.start.getTime() === selectedTime?.start.getTime() &&
        slot.workerId === selectedTime.workerId,
    ),
  );
  const activeHour = groupedSlots.some((group) => group.hour === requestedHour)
    ? requestedHour
    : (selectedGroup?.hour ?? groupedSlots[0]?.hour ?? "");
  const activeGroup = groupedSlots.find((group) => group.hour === activeHour);

  useEffect(() => {
    if (
      selectedTime &&
      hasRecommendationView &&
      !recommendedSlots.some(
        (slot) =>
          slot.start.getTime() === selectedTime.start.getTime() &&
          slot.workerId === selectedTime.workerId,
      )
    ) {
      setShowAllSlots(true);
    }
  }, [hasRecommendationView, recommendedSlots, selectedTime]);

  useEffect(() => {
    setShowAllSlots(false);
  }, [selectedDay]);

  return (
    <FormField
      control={form.control}
      name="time"
      render={({ field }) => (
        <FormItem className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
                <Clock3 className="size-4" />
              </span>
              <div>
                <h2 className="text-xl font-medium tracking-tight">
                  Odaberite vrijeme
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {selectedDate
                    ? format(selectedDate, "EEEE, d. MMMM", { locale: hr })
                    : "Dostupni početci termina"}
                </p>
                {hasRecommendationView && !showAllSlots && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Izdvojeni su termini koji bolje popunjavaju raspored.
                  </p>
                )}
              </div>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-normal text-muted-foreground">
              {availableSlots.length} termina
            </span>
          </div>
          <FormControl>
            <div className="space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {hasRecommendationView && !showAllSlots
                    ? "Preporučeni termini"
                    : "Odaberite sat"}
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                  {groupedSlots.map((group) => {
                    const active = group.hour === activeHour;
                    return (
                      <button
                        key={group.hour}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRequestedHour(group.hour)}
                        className={`flex h-11 min-w-[62px] shrink-0 items-center justify-center gap-0.5 rounded-xl px-4 outline-none transition focus-visible:ring-2 focus-visible:ring-primary ${
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-muted/60 text-foreground hover:bg-primary/10"
                        }`}
                      >
                        <span className="text-base font-medium">
                          {group.hour}
                        </span>
                        <span className="mt-1 text-[10px] opacity-65">h</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeGroup && (
                <section
                  aria-label={`Dostupni termini u ${activeGroup.hour} sati`}
                  className="rounded-2xl bg-muted/30 p-3 sm:p-4"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-medium tracking-tight">
                      Dostupno u {activeGroup.hour} sati
                    </p>
                    <span className="text-xs font-normal text-muted-foreground">
                      {activeGroup.slots.length} opcija
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-5">
                    {activeGroup.slots.map((slot) => {
                      const selected =
                        selectedTime?.start.getTime() ===
                          slot.start.getTime() &&
                        selectedTime.workerId === slot.workerId;
                      const label = formatInTimeZone(
                        slot.start,
                        slot.timeZone ?? "Europe/Zagreb",
                        "HH:mm",
                      );
                      return (
                        <button
                          key={`${slot.workerId}-${slot.start.toISOString()}`}
                          type="button"
                          aria-label={`Odaberi ${label}`}
                          aria-pressed={selected}
                          onClick={() => {
                            field.onChange(slot);
                            handleSelectTime(slot);
                          }}
                          className={`h-11 rounded-xl px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-primary ${
                            selected
                              ? "bg-primary font-medium text-primary-foreground shadow-sm"
                              : "bg-card font-normal text-foreground shadow-sm ring-1 ring-black/5 hover:bg-primary/10"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {hasRecommendationView && (
                <button
                  type="button"
                  onClick={() => setShowAllSlots((current) => !current)}
                  className="w-full rounded-xl border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {showAllSlots
                    ? "Prikaži samo preporučene termine"
                    : `Prikaži sva vremena (${availableSlots.length})`}
                </button>
              )}
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export default TimeSelector;
