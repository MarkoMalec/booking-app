"use client";

import { CalendarOff, Copy } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { SettingsCard, SettingsForm } from "./SettingsForm";
import { DateRanges, LabeledInput, toInstant, type DateRange } from "./fields";

const DAYS = [
  "Nedjelja",
  "Ponedjeljak",
  "Utorak",
  "Srijeda",
  "Četvrtak",
  "Petak",
  "Subota",
] as const;

export type OpeningHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export type OpeningHoursValue = {
  timezone: string;
  openingHours: OpeningHour[];
  closures: DateRange[];
};

export function OpeningHoursForm({ initial }: { initial: OpeningHoursValue }) {
  return (
    <SettingsForm
      initial={initial}
      savedMessage="Radno vrijeme je spremljeno."
      toPatch={(value) => ({
        timezone: value.timezone,
        openingHours: value.openingHours,
        closures: value.closures.map((closure) => ({
          ...closure,
          startsAt: toInstant(closure.startsAt),
          endsAt: toInstant(closure.endsAt),
        })),
      })}
    >
      {(value, patch) => {
        const firstOpen = value.openingHours.find((hours) => !hours.isClosed);
        return (
          <>
            <SettingsCard
              title="Tjedno radno vrijeme"
              description="Online se nude samo termini unutar ovih sati. Smjene, pauze i odsutnosti djelatnika uređuju se zasebno."
              action={
                firstOpen && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      patch({
                        openingHours: value.openingHours.map((hours) =>
                          hours.isClosed
                            ? hours
                            : {
                                ...hours,
                                opensAt: firstOpen.opensAt,
                                closesAt: firstOpen.closesAt,
                              },
                        ),
                      })
                    }
                  >
                    <Copy className="mr-2 size-4" />
                    Primijeni na sve otvorene dane
                  </Button>
                )
              }
            >
              <div className="space-y-2">
                {value.openingHours.map((hours, index) => (
                  <div
                    key={hours.dayOfWeek}
                    className="grid grid-cols-2 items-center gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,140px)_minmax(0,120px)_minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    <span className="font-medium">{DAYS[hours.dayOfWeek]}</span>
                    <label className="flex items-center justify-end gap-2 text-sm sm:justify-start">
                      <Switch
                        checked={!hours.isClosed}
                        onCheckedChange={(open) =>
                          patch({
                            openingHours: value.openingHours.map(
                              (entry, entryIndex) =>
                                entryIndex === index
                                  ? { ...entry, isClosed: !open }
                                  : entry,
                            ),
                          })
                        }
                      />
                      <span className="text-muted-foreground">
                        {hours.isClosed ? "Zatvoreno" : "Otvoreno"}
                      </span>
                    </label>
                    <Input
                      type="time"
                      aria-label={`${DAYS[hours.dayOfWeek]} — otvaranje`}
                      disabled={hours.isClosed}
                      value={hours.opensAt}
                      onChange={(event) =>
                        patch({
                          openingHours: value.openingHours.map(
                            (entry, entryIndex) =>
                              entryIndex === index
                                ? { ...entry, opensAt: event.target.value }
                                : entry,
                          ),
                        })
                      }
                    />
                    <Input
                      type="time"
                      aria-label={`${DAYS[hours.dayOfWeek]} — zatvaranje`}
                      disabled={hours.isClosed}
                      value={hours.closesAt}
                      onChange={(event) =>
                        patch({
                          openingHours: value.openingHours.map(
                            (entry, entryIndex) =>
                              entryIndex === index
                                ? { ...entry, closesAt: event.target.value }
                                : entry,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </SettingsCard>

            <SettingsCard
              title="Praznici i zatvaranja"
              description="Razdoblja u kojima lokacija ne radi unatoč redovnom radnom vremenu. Termini se u njima ne nude."
            >
              <DateRanges
                ranges={value.closures}
                onChange={(closures) => patch({ closures })}
                addLabel="Dodaj zatvaranje"
                emptyLabel="Nema najavljenih zatvaranja. Dodajte praznik ili godišnji odmor lokacije."
              />
            </SettingsCard>

            <SettingsCard
              title="Vremenska zona"
              description="Svi sati na ovoj stranici i u javnom obrascu tumače se u ovoj zoni."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <LabeledInput
                  label="IANA zona"
                  value={value.timezone}
                  onChange={(timezone) => patch({ timezone })}
                  description="npr. Europe/Zagreb"
                />
                <p className="flex items-end gap-2 text-sm text-muted-foreground">
                  <CalendarOff className="mb-1 size-4 shrink-0" />
                  Promjena zone pomiče kako se postojeći termini prikazuju, ne i
                  kada se stvarno događaju.
                </p>
              </div>
            </SettingsCard>
          </>
        );
      }}
    </SettingsForm>
  );
}
