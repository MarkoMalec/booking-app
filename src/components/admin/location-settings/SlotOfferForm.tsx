"use client";

import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import type { OnlineBookingSlotMode } from "~/lib/scheduling/slotRanking";
import { SchedulingOptimizationExample } from "~/components/admin/SchedulingOptimizationExample";
import { SettingsCard, SettingsForm } from "./SettingsForm";

const SLOT_MODE_OPTIONS: {
  value: OnlineBookingSlotMode;
  title: string;
  description: string;
  recommended?: boolean;
}[] = [
  {
    value: "ALL",
    title: "Svi dostupni termini",
    description:
      "Kupci vide svaki mogući početak termina. Najbolje za nove lokacije i dane s manjom potražnjom.",
  },
  {
    value: "REDUCE_GAPS",
    title: "Prvo preporuči bolje termine",
    description:
      "Termini koji ostavljaju manje teško iskoristivih praznina prikazuju se prvi, a kupac i dalje može otvoriti sva vremena.",
    recommended: true,
  },
  {
    value: "ELIMINATE_GAPS",
    title: "Samo termini uz postojeće obveze",
    description:
      "Online se nude termini neposredno prije ili poslije postojećeg termina, pauze ili odsutnosti. U odvojenom praznom dijelu smjene nude se sva vremena.",
  },
];

export function SlotOfferForm({
  initial,
}: {
  initial: { onlineBookingSlotMode: OnlineBookingSlotMode };
}) {
  return (
    <SettingsForm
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
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
                          Preporučeno
                        </span>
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
