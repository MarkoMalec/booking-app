"use client";

import { Badge } from "~/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import type { OnlineBookingSlotMode } from "~/lib/scheduling/slotRanking";
import { SLOT_MODE_OPTIONS } from "./slot-modes";
import { SchedulingOptimizationExample } from "~/components/admin/SchedulingOptimizationExample";
import {
  SettingsCard,
  SettingsForm,
} from "~/components/admin/settings/SettingsForm";

export function SlotOfferForm({
  initial,
}: {
  initial: { onlineBookingSlotMode: OnlineBookingSlotMode };
}) {
  return (
    <SettingsForm
      applyToAllLocations
      initial={initial}
      savedMessage="Način ponude termina je spremljen."
      toPatch={(value) => ({
        onlineBookingSlotMode: value.onlineBookingSlotMode,
      })}
    >
      {(value, patch) => (
        <SettingsCard
          title="Koje termine kupac vidi"
          description="Ova postavka utječe samo na javni obrazac. Djelatnici u kalendaru i dalje mogu koristiti svaki stvarno slobodan termin."
        >
          <RadioGroup
            value={value.onlineBookingSlotMode}
            onValueChange={(next: OnlineBookingSlotMode) =>
              patch({ onlineBookingSlotMode: next })
            }
            className="grid gap-3 lg:grid-cols-3"
          >
            {SLOT_MODE_OPTIONS.map((option) => (
              <div
                key={option.value}
                className={`relative rounded-xl border transition-colors hover:border-primary/50 ${
                  value.onlineBookingSlotMode === option.value
                    ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                    : "bg-background"
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3 p-4 pr-11">
                  <RadioGroupItem value={option.value} className="mt-1" />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {option.title}
                      {option.recommended && (
                        <Badge variant="info">Preporučeno</Badge>
                      )}
                    </span>
                    <span className="mt-1 block text-sm leading-5 text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </label>
                <SchedulingOptimizationExample mode={option.value} />
              </div>
            ))}
          </RadioGroup>
        </SettingsCard>
      )}
    </SettingsForm>
  );
}
