"use client";

import { useState } from "react";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Switch } from "~/components/ui/switch";
import type { OnlineBookingSlotMode } from "~/lib/scheduling/slotRanking";
import {
  MAX_WAITLIST_RESPONSE_MINUTES,
  MIN_WAITLIST_RESPONSE_MINUTES,
  responseWindowLabel,
  WAITLIST_MODE_LABELS,
  type WaitlistSettings,
} from "~/lib/waitlist/settings";
import { plural } from "~/lib/dashboard/labels";
import { WAITLIST_MODES } from "~/lib/waitlist/contracts";
import { SchedulingOptimizationExample } from "./SchedulingOptimizationExample";

const DAYS = [
  "Nedjelja",
  "Ponedjeljak",
  "Utorak",
  "Srijeda",
  "Četvrtak",
  "Petak",
  "Subota",
] as const;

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

type BusinessSettings = WaitlistSettings & {
  timezone: string;
  bookingHorizonDays: number;
  minimumLeadMinutes: number;
  slotIntervalMinutes: number;
  onlineBookingSlotMode: OnlineBookingSlotMode;
  multiServiceBookingMode:
    | "SINGLE_SERVICE"
    | "SAME_WORKER"
    | "PREFER_SAME_WORKER"
    | "ALLOW_DIFFERENT_WORKERS";
  maxInterServiceWaitMinutes: 0 | 5 | 10 | 15;
  clientCancellationEnabled: boolean;
  clientCancellationCutoffMinutes: number;
  openingHours: {
    dayOfWeek: number;
    opensAt: string;
    closesAt: string;
    isClosed: boolean;
  }[];
  closures: { startsAt: string; endsAt: string; reason: string }[];
};

/** How close to the start a client may still call the visit off themselves. */
const CANCELLATION_CUTOFFS = [
  { value: 0, label: "Do samog početka" },
  { value: 120, label: "2 sata prije" },
  { value: 240, label: "4 sata prije" },
  { value: 720, label: "12 sati prije" },
  { value: 1440, label: "24 sata prije" },
  { value: 2880, label: "2 dana prije" },
  { value: 10080, label: "7 dana prije" },
] as const;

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

function toLocalInput(value: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function toInstant(value: string): string {
  return new Date(value).toISOString();
}

async function saveJson(url: string, value: unknown) {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const body = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Spremanje nije uspjelo.");
}

export function BusinessScheduleEditor({
  initialSettings,
  canManageBookingIntervals,
  waitlistEntitled = true,
  unattendedServiceCount = 0,
}: {
  initialSettings: BusinessSettings;
  canManageBookingIntervals: boolean;
  /** False when the plan does not include the waiting list. */
  waitlistEntitled?: boolean;
  /** Services here with a mjesto za međutermin, which this razmak resizes. */
  unattendedServiceCount?: number;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const saveBusiness = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const settingsPayload: Partial<BusinessSettings> = { ...settings };
      if (!canManageBookingIntervals) {
        delete settingsPayload.slotIntervalMinutes;
      }
      await saveJson("/api/admin/scheduling/settings", {
        ...settingsPayload,
        closures: settings.closures.map((closure) => ({
          ...closure,
          startsAt: toInstant(closure.startsAt),
          endsAt: toInstant(closure.endsAt),
        })),
      });
      setMessage("Postavke lokacije su spremljene.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-8 pb-12">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">
          Dostupnost i radno vrijeme
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Termini se nude samo unutar radnog vremena odabrane lokacije. Smjene,
          pauze i odsutnosti uređuju se zasebno na profilu svakog djelatnika.
        </p>
      </div>

      {message && (
        <p className="rounded-md border bg-background p-3 text-sm">{message}</p>
      )}

      <section className="space-y-5 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-semibold">Postavke lokacije</h2>
          <p className="text-sm text-muted-foreground">
            Vrijede za javne rezervacije i djelatnike na odabranoj lokaciji.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <LabeledInput
            label="Vremenska zona"
            value={settings.timezone}
            onChange={(value) => setSettings({ ...settings, timezone: value })}
          />
          <LabeledInput
            label="Rezervacije unaprijed (dani)"
            type="number"
            value={String(settings.bookingHorizonDays)}
            onChange={(value) =>
              setSettings({ ...settings, bookingHorizonDays: Number(value) })
            }
          />
          <LabeledInput
            label="Minimalna najava (minute)"
            type="number"
            value={String(settings.minimumLeadMinutes)}
            onChange={(value) =>
              setSettings({ ...settings, minimumLeadMinutes: Number(value) })
            }
          />
          <LabeledInput
            label="Razmak početaka (minute)"
            type="number"
            value={String(settings.slotIntervalMinutes)}
            disabled={!canManageBookingIntervals}
            onChange={(value) =>
              setSettings({ ...settings, slotIntervalMinutes: Number(value) })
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
            {plural(unattendedServiceCount, "usluge", "usluge", "usluga")} na
            ovoj lokaciji. Uz {settings.slotIntervalMinutes} min razmaka
            iskoristivo je trajanje međutermina umanjeno za{" "}
            {2 * settings.slotIntervalMinutes} min.
          </p>
        )}

        <div className="space-y-3 border-t pt-5">
          <div>
            <h3 className="font-medium">Optimizacija online rasporeda</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Ova postavka utječe samo na javni obrazac. Djelatnici u kalendaru
              i dalje mogu koristiti svaki stvarno slobodan termin.
            </p>
          </div>
          <RadioGroup
            value={settings.onlineBookingSlotMode}
            onValueChange={(value: OnlineBookingSlotMode) =>
              setSettings((current) => ({
                ...current,
                onlineBookingSlotMode: value,
              }))
            }
            className="grid gap-3 lg:grid-cols-3"
          >
            {SLOT_MODE_OPTIONS.map((option) => (
              <div
                key={option.value}
                className={`relative rounded-xl border transition-colors hover:border-primary/50 ${
                  settings.onlineBookingSlotMode === option.value
                    ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                    : "bg-background"
                }`}
              >
                <label className="flex h-full cursor-pointer items-start gap-3 p-4 pr-11">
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
        </div>

        <div className="space-y-4 border-t pt-5">
          <div>
            <h3 className="font-medium">Više usluga u jednoj rezervaciji</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Redoslijed koji kupac odabere ostaje nepromijenjen. Sustav
              prikazuje samo vremena za koja postoji cijeli izvediv raspored.
            </p>
          </div>
          <RadioGroup
            value={settings.multiServiceBookingMode}
            onValueChange={(
              value: BusinessSettings["multiServiceBookingMode"],
            ) =>
              setSettings((current) => ({
                ...current,
                multiServiceBookingMode: value,
              }))
            }
            className="grid gap-3 lg:grid-cols-2"
          >
            {MULTI_SERVICE_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:border-primary/50 ${
                  settings.multiServiceBookingMode === option.value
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
              value={settings.maxInterServiceWaitMinutes}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  maxInterServiceWaitMinutes: Number(event.target.value) as
                    0 | 5 | 10 | 15,
                }))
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
        </div>

        <div className="space-y-3">
          <h3 className="font-medium">Otkazivanje termina</h3>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={settings.clientCancellationEnabled}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  clientCancellationEnabled: event.target.checked,
                }))
              }
            />
            <span>
              <span className="font-medium">
                Klijent može sam otkazati termin
              </span>
              <span className="mt-1 block text-muted-foreground">
                Iz poveznice koju dobije pri rezervaciji. Termin se odmah
                oslobađa i nudi listi čekanja.
              </span>
            </span>
          </label>
          <label className="block max-w-sm text-sm font-medium">
            Najkasnije otkazivanje
            <select
              className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 disabled:opacity-60"
              disabled={!settings.clientCancellationEnabled}
              value={settings.clientCancellationCutoffMinutes}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  clientCancellationCutoffMinutes: Number(event.target.value),
                }))
              }
            >
              {CANCELLATION_CUTOFFS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">
              Nakon toga poveznica upućuje klijenta da vas nazove, pa termin
              preblizu početka ne ostane prazan bez vašeg znanja.
            </span>
          </label>
        </div>

        <div className="space-y-2">
          <h3 className="font-medium">Radno vrijeme lokacije</h3>
          {settings.openingHours.map((hours, index) => (
            <div
              key={hours.dayOfWeek}
              className="grid grid-cols-2 items-center gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,140px)_minmax(0,90px)_minmax(0,1fr)_minmax(0,1fr)]"
            >
              <span className="font-medium">{DAYS[hours.dayOfWeek]}</span>
              <label className="flex items-center justify-end gap-2 text-sm sm:justify-start">
                <input
                  type="checkbox"
                  checked={!hours.isClosed}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      openingHours: current.openingHours.map(
                        (entry, entryIndex) =>
                          entryIndex === index
                            ? { ...entry, isClosed: !event.target.checked }
                            : entry,
                      ),
                    }))
                  }
                />
                Otvoreno
              </label>
              <Input
                type="time"
                disabled={hours.isClosed}
                value={hours.opensAt}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    openingHours: current.openingHours.map(
                      (entry, entryIndex) =>
                        entryIndex === index
                          ? { ...entry, opensAt: event.target.value }
                          : entry,
                    ),
                  }))
                }
              />
              <Input
                type="time"
                disabled={hours.isClosed}
                value={hours.closesAt}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    openingHours: current.openingHours.map(
                      (entry, entryIndex) =>
                        entryIndex === index
                          ? { ...entry, closesAt: event.target.value }
                          : entry,
                    ),
                  }))
                }
              />
            </div>
          ))}
        </div>

        <WaitlistSettingsCard
          settings={settings}
          entitled={waitlistEntitled}
          onChange={(patch) =>
            setSettings((current) => ({ ...current, ...patch }))
          }
        />

        <DateRanges
          title="Praznici i zatvaranja lokacije"
          ranges={settings.closures}
          onChange={(closures) => setSettings({ ...settings, closures })}
          addLabel="Dodaj zatvaranje"
        />

        <Button type="button" onClick={saveBusiness} disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" />}
          Spremi postavke lokacije
        </Button>
      </section>
    </div>
  );
}

function LabeledInput({
  label,
  value,
  type = "text",
  onChange,
  disabled = false,
  description,
}: {
  label: string;
  value: string;
  type?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  description?: string;
}) {
  return (
    <label className="space-y-1 text-sm font-medium">
      <span>{label}</span>
      <Input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {description && (
        <span className="block text-xs font-normal text-muted-foreground">
          {description}
        </span>
      )}
    </label>
  );
}

function DateRanges({
  title,
  ranges,
  onChange,
  addLabel,
}: {
  title: string;
  ranges: { startsAt: string; endsAt: string; reason: string }[];
  onChange: (
    ranges: { startsAt: string; endsAt: string; reason: string }[],
  ) => void;
  addLabel: string;
}) {
  return (
    <div className="space-y-2">
      <h3 className="font-medium">{title}</h3>
      {ranges.map((range, index) => (
        <div
          key={index}
          className="grid min-w-0 gap-2 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:border-0 lg:p-0"
        >
          <Input
            type="datetime-local"
            value={toLocalInput(range.startsAt)}
            onChange={(event) =>
              onChange(
                ranges.map((entry, entryIndex) =>
                  entryIndex === index
                    ? { ...entry, startsAt: event.target.value }
                    : entry,
                ),
              )
            }
          />
          <Input
            type="datetime-local"
            value={toLocalInput(range.endsAt)}
            onChange={(event) =>
              onChange(
                ranges.map((entry, entryIndex) =>
                  entryIndex === index
                    ? { ...entry, endsAt: event.target.value }
                    : entry,
                ),
              )
            }
          />
          <Input
            className="sm:col-span-2 lg:col-span-1"
            placeholder="Razlog"
            value={range.reason}
            onChange={(event) =>
              onChange(
                ranges.map((entry, entryIndex) =>
                  entryIndex === index
                    ? { ...entry, reason: event.target.value }
                    : entry,
                ),
              )
            }
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Ukloni"
            className="justify-self-end sm:col-span-2 lg:col-span-1"
            onClick={() =>
              onChange(ranges.filter((_, entryIndex) => entryIndex !== index))
            }
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="w-full sm:w-auto"
        onClick={() => {
          const start = new Date();
          start.setMinutes(0, 0, 0);
          const end = new Date(start.getTime() + 60 * 60_000);
          onChange([
            ...ranges,
            {
              startsAt: start.toISOString(),
              endsAt: end.toISOString(),
              reason: "",
            },
          ]);
        }}
      >
        <Plus /> {addLabel}
      </Button>
    </div>
  );
}

const RESPONSE_PRESETS = [15, 30, 60, 120, 240, 1440];

/**
 * Waiting-list rules for one location.
 *
 * It lives here rather than in a settings page of its own because it is the
 * same decision as the rest of this screen: what the location does with the
 * time it has. The mode is the only choice that really matters, so it is the
 * one presented as a choice; everything else follows from it and is hidden
 * until it applies.
 */
function WaitlistSettingsCard({
  settings,
  entitled,
  onChange,
}: {
  settings: WaitlistSettings;
  entitled: boolean;
  onChange: (patch: Partial<WaitlistSettings>) => void;
}) {
  const automatic = settings.waitlistMode !== "MANUAL";

  return (
    <div id="lista-cekanja" className="space-y-4 rounded-xl border p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-medium">Lista čekanja</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Kad se termin oslobodi, sustav provjeri kojim klijentima s liste
            stvarno odgovara — po usluzi, trajanju, djelatniku i traženom
            razdoblju — i javi im se umjesto vas.
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-3 text-sm">
          <span className="font-medium">
            {settings.waitlistEnabled ? "Uključeno" : "Isključeno"}
          </span>
          <Switch
            checked={settings.waitlistEnabled}
            disabled={!entitled}
            onCheckedChange={(waitlistEnabled) => onChange({ waitlistEnabled })}
          />
        </label>
      </div>

      {!entitled && (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          Lista čekanja nije uključena u vaš paket. Aktivirajte pretplatu da je
          možete uključiti.
        </p>
      )}

      {settings.waitlistEnabled && (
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
                    settings.waitlistMode === mode
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/50"
                  }`}
                >
                  <input
                    className="mt-1"
                    type="radio"
                    name="waitlist-mode"
                    checked={settings.waitlistMode === mode}
                    onChange={() => onChange({ waitlistMode: mode })}
                  />
                  <span>
                    <span className="block font-medium">{label.name}</span>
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
                    RESPONSE_PRESETS.includes(settings.waitlistResponseMinutes)
                      ? settings.waitlistResponseMinutes
                      : "custom"
                  }
                  onChange={(event) => {
                    if (event.target.value === "custom") return;
                    onChange({
                      waitlistResponseMinutes: Number(event.target.value),
                    });
                  }}
                >
                  {RESPONSE_PRESETS.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {responseWindowLabel(minutes)}
                    </option>
                  ))}
                  {!RESPONSE_PRESETS.includes(
                    settings.waitlistResponseMinutes,
                  ) && (
                    <option value="custom">
                      {responseWindowLabel(settings.waitlistResponseMinutes)}
                    </option>
                  )}
                </select>
                <span className="mt-1 block font-normal text-muted-foreground">
                  {settings.waitlistMode === "SEQUENTIAL"
                    ? "Termin je za to vrijeme rezerviran samo za tog klijenta i nitko ga drugi ne može uzeti."
                    : "Nakon isteka obavijest prestaje vrijediti, a termin ide sljedećoj skupini s liste."}
                </span>
              </label>

              {settings.waitlistMode === "ALL_AT_ONCE" && (
                <label className="text-sm font-medium">
                  Najviše obavijesti po terminu
                  <Input
                    className="mt-1 font-normal"
                    type="number"
                    min={1}
                    max={50}
                    value={settings.waitlistMaxOffersPerSlot}
                    onChange={(event) =>
                      onChange({
                        waitlistMaxOffersPerSlot: Math.max(
                          1,
                          Math.min(50, Number(event.target.value) || 1),
                        ),
                      })
                    }
                  />
                  <span className="mt-1 block font-normal text-muted-foreground">
                    Koliko klijenata s liste istovremeno dobiva isti termin.
                    Više znači brže popunjavanje, ali i više klijenata koji su
                    zakasnili.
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
                  value={settings.waitlistMaxPerClient}
                  onChange={(event) =>
                    onChange({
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
                  value={settings.waitlistResponseMinutes}
                  onChange={(event) =>
                    onChange({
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
                  Za precizno podešavanje ako vam ponuđeni izbor ne odgovara.
                </span>
              </label>
            </div>
          )}
        </>
      )}
    </div>
  );
}
