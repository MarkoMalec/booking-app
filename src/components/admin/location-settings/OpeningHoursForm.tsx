"use client";

import { CalendarOff, Copy } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import {
  SettingsCard,
  SettingsForm,
} from "~/components/admin/settings/SettingsForm";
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
        const monday = value.openingHours.find(
          (hours) => hours.dayOfWeek === 1 && !hours.isClosed,
        );
        // Monday first, the way the week reads; the stored order stays as is.
        const week = [...value.openingHours.entries()].sort(
          ([, a], [, b]) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7),
        );
        return (
          <>
            <SettingsCard
              title="Tjedni raspored"
              action={
                monday && (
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
                                opensAt: monday.opensAt,
                                closesAt: monday.closesAt,
                              },
                        ),
                      })
                    }
                  >
                    <Copy className="size-4" />
                    Kopiraj ponedjeljak na sve radne dane
                  </Button>
                )
              }
            >
              <div className="divide-y">
                {week.map(([index, hours]) => (
                  <div
                    key={hours.dayOfWeek}
                    className="grid grid-cols-2 items-center gap-3 py-2.5 sm:grid-cols-[9rem_9rem_minmax(0,1fr)]"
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
                      <span className="text-muted-foreground">Otvoreno</span>
                    </label>
                    {hours.isClosed ? (
                      <span className="col-span-2 text-sm text-muted-foreground sm:col-span-1">
                        Zatvoreno cijeli dan
                      </span>
                    ) : (
                      <span className="col-span-2 flex items-center gap-2 sm:col-span-1">
                        <Input
                          type="time"
                          className="w-32"
                          aria-label={`${DAYS[hours.dayOfWeek]} od`}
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
                        <span className="text-muted-foreground">–</span>
                        <Input
                          type="time"
                          className="w-32"
                          aria-label={`${DAYS[hours.dayOfWeek]} do`}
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
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </SettingsCard>

            <SettingsCard
              title="Zatvaranja i praznici"
              description="Razdoblja u kojima lokacija ne radi. Termini se u njima ne nude."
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
              description="Sva vremena za ovu lokaciju prikazuju se u ovoj zoni."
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
