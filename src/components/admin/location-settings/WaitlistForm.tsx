"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import {
  MAX_WAITLIST_RESPONSE_MINUTES,
  MIN_WAITLIST_RESPONSE_MINUTES,
  responseWindowLabel,
  WAITLIST_MODE_LABELS,
  type WaitlistSettings,
} from "~/lib/waitlist/settings";
import { WAITLIST_MODES } from "~/lib/waitlist/contracts";
import {
  SettingsCard,
  SettingsForm,
} from "~/components/admin/settings/SettingsForm";

const RESPONSE_PRESETS = [15, 30, 60, 120, 240, 1440];

/**
 * Waiting-list rules for one location.
 *
 * The mode is the only choice that really matters, so it is the one presented
 * as a choice; everything else follows from it and stays hidden until it
 * applies. Which *messages* go out around the list is a business-wide e-mail
 * decision and lives with the other automatic messages, linked from here.
 */
export function WaitlistForm({
  initial,
  entitled,
  automationHref,
  embedded = false,
}: {
  initial: WaitlistSettings;
  /** False when the plan does not include the waiting list. */
  entitled: boolean;
  automationHref: string;
  /**
   * True when the form is shown inside a dialog that already names it and
   * that was opened from the automation screen it would otherwise link to.
   */
  embedded?: boolean;
}) {
  return (
    <SettingsForm
      applyToAllLocations
      initial={initial}
      disabled={!entitled}
      savedMessage="Postavke liste čekanja su spremljene."
      toPatch={(value) => ({
        waitlistEnabled: value.waitlistEnabled,
        waitlistMode: value.waitlistMode,
        waitlistResponseMinutes: value.waitlistResponseMinutes,
        waitlistMaxOffersPerSlot: value.waitlistMaxOffersPerSlot,
        waitlistMaxPerClient: value.waitlistMaxPerClient,
      })}
    >
      {(value, patch) => {
        const automatic = value.waitlistMode !== "MANUAL";
        return (
          <>
            <SettingsCard
              title={embedded ? undefined : "Lista čekanja"}
              description="Kad se termin oslobodi, sustav provjeri kojim klijentima s liste stvarno odgovara — po usluzi, trajanju, djelatniku i traženom razdoblju — i javi im se umjesto vas."
              action={
                <label className="flex shrink-0 items-center gap-3 text-sm">
                  <span className="font-medium">
                    {value.waitlistEnabled ? "Uključeno" : "Isključeno"}
                  </span>
                  <Switch
                    checked={value.waitlistEnabled}
                    disabled={!entitled}
                    onCheckedChange={(waitlistEnabled) =>
                      patch({ waitlistEnabled })
                    }
                  />
                </label>
              }
            >
              {!entitled && (
                <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                  Lista čekanja nije uključena u vaš paket. Aktivirajte
                  pretplatu da je možete uključiti.
                </p>
              )}

              {value.waitlistEnabled && (
                <>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">
                      Kome se javljamo kad se termin oslobodi?
                    </p>
                    {WAITLIST_MODES.map((mode) => {
                      const label = WAITLIST_MODE_LABELS[mode];
                      return (
                        <label
                          key={mode}
                          className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${
                            value.waitlistMode === mode
                              ? "border-primary bg-primary/5"
                              : "hover:bg-muted/50"
                          }`}
                        >
                          <input
                            className="mt-1"
                            type="radio"
                            name="waitlist-mode"
                            checked={value.waitlistMode === mode}
                            onChange={() => patch({ waitlistMode: mode })}
                          />
                          <span>
                            <span className="block font-medium">
                              {label.name}
                            </span>
                            <span className="mt-0.5 block text-sm text-muted-foreground">
                              {label.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {automatic && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-sm font-medium">
                        Rok za odgovor
                        <select
                          className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm font-normal"
                          value={
                            RESPONSE_PRESETS.includes(
                              value.waitlistResponseMinutes,
                            )
                              ? value.waitlistResponseMinutes
                              : "custom"
                          }
                          onChange={(event) => {
                            if (event.target.value === "custom") return;
                            patch({
                              waitlistResponseMinutes: Number(
                                event.target.value,
                              ),
                            });
                          }}
                        >
                          {RESPONSE_PRESETS.map((minutes) => (
                            <option key={minutes} value={minutes}>
                              {responseWindowLabel(minutes)}
                            </option>
                          ))}
                          {!RESPONSE_PRESETS.includes(
                            value.waitlistResponseMinutes,
                          ) && (
                            <option value="custom">
                              {responseWindowLabel(
                                value.waitlistResponseMinutes,
                              )}
                            </option>
                          )}
                        </select>
                        <span className="mt-1 block font-normal text-muted-foreground">
                          {value.waitlistMode === "SEQUENTIAL"
                            ? "Termin je za to vrijeme rezerviran samo za tog klijenta i nitko ga drugi ne može uzeti."
                            : "Nakon isteka obavijest prestaje vrijediti, a termin ide sljedećoj skupini s liste."}
                        </span>
                      </label>

                      {value.waitlistMode === "ALL_AT_ONCE" && (
                        <label className="text-sm font-medium">
                          Najviše obavijesti po terminu
                          <Input
                            className="mt-1 font-normal"
                            type="number"
                            min={1}
                            max={50}
                            value={value.waitlistMaxOffersPerSlot}
                            onChange={(event) =>
                              patch({
                                waitlistMaxOffersPerSlot: Math.max(
                                  1,
                                  Math.min(50, Number(event.target.value) || 1),
                                ),
                              })
                            }
                          />
                          <span className="mt-1 block font-normal text-muted-foreground">
                            Koliko klijenata s liste istovremeno dobiva isti
                            termin. Više znači brže popunjavanje, ali i više
                            klijenata koji su zakasnili.
                          </span>
                        </label>
                      )}

                      <label className="text-sm font-medium">
                        Najviše prijava po klijentu
                        <Input
                          className="mt-1 font-normal"
                          type="number"
                          min={1}
                          max={20}
                          value={value.waitlistMaxPerClient}
                          onChange={(event) =>
                            patch({
                              waitlistMaxPerClient: Math.max(
                                1,
                                Math.min(20, Number(event.target.value) || 1),
                              ),
                            })
                          }
                        />
                        <span className="mt-1 block font-normal text-muted-foreground">
                          Sprječava da jedan klijent zauzme cijelu listu s više
                          otvorenih zahtjeva.
                        </span>
                      </label>

                      <label className="text-sm font-medium sm:col-span-2">
                        Rok u minutama
                        <Input
                          className="mt-1 font-normal"
                          type="number"
                          min={MIN_WAITLIST_RESPONSE_MINUTES}
                          max={MAX_WAITLIST_RESPONSE_MINUTES}
                          value={value.waitlistResponseMinutes}
                          onChange={(event) =>
                            patch({
                              waitlistResponseMinutes: Math.max(
                                MIN_WAITLIST_RESPONSE_MINUTES,
                                Math.min(
                                  MAX_WAITLIST_RESPONSE_MINUTES,
                                  Number(event.target.value) ||
                                    MIN_WAITLIST_RESPONSE_MINUTES,
                                ),
                              ),
                            })
                          }
                        />
                        <span className="mt-1 block font-normal text-muted-foreground">
                          Za precizno podešavanje ako vam ponuđeni izbor ne
                          odgovara.
                        </span>
                      </label>
                    </div>
                  )}
                </>
              )}
            </SettingsCard>

            {value.waitlistEnabled && !embedded && (
              <Link
                href={automationHref}
                className="flex items-center justify-between gap-4 rounded-xl border border-dashed p-4 text-sm transition hover:border-primary/50 hover:bg-muted/40"
              >
                <span>
                  <span className="block font-medium">
                    Poruke oko liste čekanja
                  </span>
                  <span className="mt-0.5 block text-muted-foreground">
                    Potvrda prijave i obavijest o zatvaranju uređuju se s
                    ostalim automatskim porukama.
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            )}
          </>
        );
      }}
    </SettingsForm>
  );
}
