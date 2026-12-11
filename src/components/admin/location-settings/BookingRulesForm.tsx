"use client";

import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { plural } from "~/lib/dashboard/labels";
import { SettingsCard, SettingsForm } from "./SettingsForm";
import { LabeledInput } from "./fields";

const MULTI_SERVICE_OPTIONS = [
  {
    value: "SINGLE_SERVICE" as const,
    title: "Samo jedna usluga",
    description: "Kupac može odabrati samo jednu uslugu po rezervaciji.",
  },
  {
    value: "SAME_WORKER" as const,
    title: "Jedan djelatnik za sve usluge",
    description:
      "Više usluga je dopušteno samo ako isti djelatnik može odraditi cijeli odabir.",
  },
  {
    value: "PREFER_SAME_WORKER" as const,
    title: "Preferiraj jednog djelatnika",
    description:
      "Najprije se traži cijeli termin kod jedne osobe, a podjela se koristi samo kada takvog termina nema.",
    recommended: true,
  },
  {
    value: "ALLOW_DIFFERENT_WORKERS" as const,
    title: "Dopusti različite djelatnike",
    description:
      "Odmah se razmatra cijeli lanac usluga kod jednog ili više djelatnika.",
  },
];

export type BookingRulesValue = {
  bookingHorizonDays: number;
  minimumLeadMinutes: number;
  slotIntervalMinutes: number;
  multiServiceBookingMode: (typeof MULTI_SERVICE_OPTIONS)[number]["value"];
  maxInterServiceWaitMinutes: 0 | 5 | 10 | 15;
};

export function BookingRulesForm({
  initial,
  canManageBookingIntervals,
  unattendedServiceCount,
}: {
  initial: BookingRulesValue;
  canManageBookingIntervals: boolean;
  /** Services with a gap another client can be booked into. */
  unattendedServiceCount: number;
}) {
  return (
    <SettingsForm
      initial={initial}
      savedMessage="Pravila rezervacija su spremljena."
      toPatch={(value) => ({
        bookingHorizonDays: value.bookingHorizonDays,
        minimumLeadMinutes: value.minimumLeadMinutes,
        multiServiceBookingMode: value.multiServiceBookingMode,
        maxInterServiceWaitMinutes: value.maxInterServiceWaitMinutes,
        ...(canManageBookingIntervals
          ? { slotIntervalMinutes: value.slotIntervalMinutes }
          : {}),
      })}
    >
      {(value, patch) => (
        <>
          <SettingsCard
            title="Kada se smije rezervirati"
            description="Koliko unaprijed je raspored otvoren i koliko prije termina se još može rezervirati."
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <LabeledInput
                label="Rezervacije unaprijed (dani)"
                type="number"
                value={String(value.bookingHorizonDays)}
                onChange={(next) => patch({ bookingHorizonDays: Number(next) })}
                description="Koliko daleko u budućnost kupac vidi slobodne termine."
              />
              <LabeledInput
                label="Minimalna najava (minute)"
                type="number"
                value={String(value.minimumLeadMinutes)}
                onChange={(next) => patch({ minimumLeadMinutes: Number(next) })}
                description="Termin bliži od ovoga više se ne nudi online."
              />
              <LabeledInput
                label="Razmak početaka (minute)"
                type="number"
                value={String(value.slotIntervalMinutes)}
                disabled={!canManageBookingIntervals}
                onChange={(next) =>
                  patch({ slotIntervalMinutes: Number(next) })
                }
                description="Zadana mreža početaka i najmanji razmak oko rezervacija. Usluga ili djelatnik mogu imati vlastitu vrijednost."
              />
            </div>
            {unattendedServiceCount > 0 && (
              <p
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                role="status"
              >
                Razmak početaka vrijedi i na oba ruba mjesta za međutermin, pa
                mijenja koliko vremena ostaje drugom klijentu kod{" "}
                {unattendedServiceCount}{" "}
                {plural(unattendedServiceCount, "usluge", "usluge", "usluga")}{" "}
                na ovoj lokaciji. Uz {value.slotIntervalMinutes} min razmaka
                iskoristivo je trajanje međutermina umanjeno za{" "}
                {2 * value.slotIntervalMinutes} min.
              </p>
            )}
          </SettingsCard>

          <SettingsCard
            title="Više usluga u jednoj rezervaciji"
            description="Redoslijed koji kupac odabere ostaje nepromijenjen. Sustav prikazuje samo vremena za koja postoji cijeli izvediv raspored."
          >
            <RadioGroup
              value={value.multiServiceBookingMode}
              onValueChange={(
                next: BookingRulesValue["multiServiceBookingMode"],
              ) => patch({ multiServiceBookingMode: next })}
              className="grid gap-3 lg:grid-cols-2"
            >
              {MULTI_SERVICE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:border-primary/50 ${
                    value.multiServiceBookingMode === option.value
                      ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                      : "bg-background"
                  }`}
                >
                  <RadioGroupItem value={option.value} className="mt-1" />
                  <span>
                    <span className="flex items-center gap-2 font-medium">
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
              ))}
            </RadioGroup>
            <label className="block max-w-sm text-sm font-medium">
              Najdulje čekanje između usluga
              <select
                className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3"
                value={value.maxInterServiceWaitMinutes}
                onChange={(event) =>
                  patch({
                    maxInterServiceWaitMinutes: Number(event.target.value) as
                      0 | 5 | 10 | 15,
                  })
                }
              >
                {[0, 5, 10, 15].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes === 0 ? "Bez čekanja" : `${minutes} minuta`}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-muted-foreground">
                Nula znači da sve usluge moraju biti neposredno jedna iza druge.
              </span>
            </label>
          </SettingsCard>
        </>
      )}
    </SettingsForm>
  );
}
