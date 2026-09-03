"use client";

import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { cn } from "~/lib/utils";
import {
  MINIMUM_ATTENDED_PHASE_MINUTES,
  MINIMUM_SERVICE_MINUTES_FOR_WINDOW,
  MINIMUM_UNATTENDED_MINUTES,
} from "~/lib/scheduling/unattendedWindow";

/** Anchored so the phase lengths read as clock times a salon recognises. */
const EXAMPLE_START_MINUTES = 14 * 60;

export type UnattendedPhaseDraft = {
  attendedBefore: number;
  unattended: number;
  attendedAfter: number;
};

/**
 * Suggested split for a service switched on for the first time: enough work on
 * each side to be recognisable, and a wait long enough to be worth selling.
 */
export function suggestUnattendedPhases(
  durationMinutes: number,
): UnattendedPhaseDraft {
  const round = (value: number) =>
    Math.max(MINIMUM_ATTENDED_PHASE_MINUTES, Math.round(value / 5) * 5);
  const attendedBefore = round(durationMinutes * 0.25);
  const unattended = Math.max(
    MINIMUM_UNATTENDED_MINUTES,
    round(durationMinutes * 0.45),
  );
  const attendedAfter =
    durationMinutes - attendedBefore - unattended >=
    MINIMUM_ATTENDED_PHASE_MINUTES
      ? durationMinutes - attendedBefore - unattended
      : MINIMUM_ATTENDED_PHASE_MINUTES;
  return {
    attendedBefore,
    unattended: Math.max(
      MINIMUM_UNATTENDED_MINUTES,
      durationMinutes - attendedBefore - attendedAfter,
    ),
    attendedAfter,
  };
}

/**
 * Keep the three phases adding up to a duration the owner just typed, shrinking
 * the wait before the work when there is not enough room to go around.
 */
export function fitUnattendedPhases(
  phases: UnattendedPhaseDraft,
  durationMinutes: number,
): UnattendedPhaseDraft {
  const attendedBefore = Math.max(
    MINIMUM_ATTENDED_PHASE_MINUTES,
    Math.min(
      phases.attendedBefore,
      durationMinutes -
        MINIMUM_UNATTENDED_MINUTES -
        MINIMUM_ATTENDED_PHASE_MINUTES,
    ),
  );
  const unattended = Math.max(
    MINIMUM_UNATTENDED_MINUTES,
    Math.min(
      phases.unattended,
      durationMinutes - attendedBefore - MINIMUM_ATTENDED_PHASE_MINUTES,
    ),
  );
  return {
    attendedBefore,
    unattended,
    attendedAfter: durationMinutes - attendedBefore - unattended,
  };
}

function clockAt(minuteOfDay: number) {
  const hours = Math.floor(minuteOfDay / 60) % 24;
  const minutes = minuteOfDay % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function PhaseInput({
  label,
  value,
  onChange,
  tone,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  tone: "attended" | "unattended";
}) {
  return (
    <label className="block text-xs font-medium text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 rounded-[2px]",
            tone === "attended" ? "bg-primary" : "bg-violet-400",
          )}
        />
        {label}
      </span>
      <Input
        className="mt-1 tabular-nums"
        type="number"
        min={
          tone === "attended"
            ? MINIMUM_ATTENDED_PHASE_MINUTES
            : MINIMUM_UNATTENDED_MINUTES
        }
        step={5}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

/**
 * The three phases of a service that leaves its worker free part-way through,
 * shown as a proportional strip so the numbers read as a shape rather than as
 * arithmetic the salon owner has to do in their head.
 */
export function ServiceUnattendedWindowField({
  enabled,
  onEnabledChange,
  phases,
  onPhasesChange,
  durationMinutes,
  slotIntervalMinutes,
  locationName,
  futureAppointmentCount,
  applyToFutureAppointments,
  onApplyToFutureAppointmentsChange,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  phases: UnattendedPhaseDraft;
  onPhasesChange: (phases: UnattendedPhaseDraft) => void;
  durationMinutes: number;
  slotIntervalMinutes: number | null;
  locationName: string | null;
  futureAppointmentCount: number;
  applyToFutureAppointments: boolean;
  onApplyToFutureAppointmentsChange: (value: boolean) => void;
}) {
  const tooShort =
    !Number.isFinite(durationMinutes) ||
    durationMinutes < MINIMUM_SERVICE_MINUTES_FOR_WINDOW;
  const total =
    phases.attendedBefore + phases.unattended + phases.attendedAfter;
  const bookable =
    slotIntervalMinutes === null
      ? null
      : phases.unattended - 2 * slotIntervalMinutes;
  const windowStart = EXAMPLE_START_MINUTES + phases.attendedBefore;
  const windowEnd = windowStart + phases.unattended;

  return (
    <div className="rounded-xl border bg-muted/20 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Label className="text-sm font-medium">
            Mjesto za međutermin u ovoj usluzi
          </Label>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Dio usluge u kojem klijent čeka, a djelatnik može primiti drugog
            klijenta. Termin klijenta i dalje traje cijelo vrijeme.
          </p>
        </div>
        <Switch
          className="shrink-0"
          checked={enabled}
          disabled={tooShort}
          onCheckedChange={onEnabledChange}
          aria-label="Uključi mjesto za međutermin"
        />
      </div>

      {tooShort && (
        <p className="mt-3 text-xs text-muted-foreground">
          Usluga mora trajati najmanje {MINIMUM_SERVICE_MINUTES_FOR_WINDOW}{" "}
          minuta da bi imala mjesto za međutermin.
        </p>
      )}

      {enabled && !tooShort && (
        <div className="mt-4 space-y-4">
          <div>
            <div className="flex h-11 overflow-hidden rounded-lg border">
              <div
                className="flex min-w-0 items-center justify-center bg-primary px-1 text-[11px] font-medium tabular-nums text-primary-foreground"
                style={{ flexGrow: phases.attendedBefore, flexBasis: 0 }}
              >
                {phases.attendedBefore}
              </div>
              <div
                className="relative flex min-w-0 items-center justify-center border-x bg-violet-100 px-1 text-[18px] font-bold font-medium tabular-nums text-primary dark:bg-violet-950 dark:text-violet-100"
                style={{ flexGrow: phases.unattended, flexBasis: 0 }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="absolute inset-0 -z-0 h-full w-full"
                >
                  <defs>
                    <pattern
                      id="a"
                      width="5"
                      height="5"
                      patternTransform="rotate(140)scale(2)"
                      patternUnits="userSpaceOnUse"
                    >
                      <rect width="100%" height="100%" fill="#fff" />
                      <path
                        fill="none"
                        stroke="#ffa02b35"
                        strokeWidth="15"
                        d="M0 10h20z"
                      />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#a)" />
                </svg>
                <strong className="z-1 relative">{phases.unattended}</strong>
              </div>
              <div
                className="flex min-w-0 items-center justify-center bg-primary px-1 text-[11px] font-medium tabular-nums text-primary-foreground"
                style={{ flexGrow: phases.attendedAfter, flexBasis: 0 }}
              >
                {phases.attendedAfter}
              </div>
            </div>
            <div className="mt-1 flex text-[10px] tabular-nums text-muted-foreground">
              <span style={{ flexGrow: phases.attendedBefore, flexBasis: 0 }}>
                {clockAt(EXAMPLE_START_MINUTES)}
              </span>
              <span style={{ flexGrow: phases.unattended, flexBasis: 0 }}>
                {clockAt(windowStart)}
              </span>
              <span style={{ flexGrow: phases.attendedAfter, flexBasis: 0 }}>
                {clockAt(windowEnd)}
              </span>
              <span className="shrink-0">
                {clockAt(EXAMPLE_START_MINUTES + total)}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <PhaseInput
              label="Rad s klijentom"
              tone="attended"
              value={phases.attendedBefore}
              onChange={(attendedBefore) =>
                onPhasesChange({ ...phases, attendedBefore })
              }
            />
            <PhaseInput
              label="Mjesto za međutermin"
              tone="unattended"
              value={phases.unattended}
              onChange={(unattended) =>
                onPhasesChange({ ...phases, unattended })
              }
            />
            <PhaseInput
              label="Rad s klijentom"
              tone="attended"
              value={phases.attendedAfter}
              onChange={(attendedAfter) =>
                onPhasesChange({ ...phases, attendedAfter })
              }
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Zbroj je trajanje usluge: <b className="tabular-nums">{total}</b>{" "}
            min.
          </p>

          {bookable !== null && slotIntervalMinutes !== null && (
            <div
              className={cn(
                "rounded-lg border px-3 py-2.5 text-xs leading-5",
                bookable > 0
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100",
              )}
              role="status"
            >
              <b>
                Razmak početaka
                {locationName ? ` na lokaciji ${locationName}` : ""} je{" "}
                {slotIntervalMinutes} min.
              </b>{" "}
              {bookable > 0 ? (
                <>
                  Djelatnik se drugom klijentu može posvetiti od{" "}
                  <b className="tabular-nums">
                    {clockAt(windowStart + slotIntervalMinutes)}
                  </b>{" "}
                  do{" "}
                  <b className="tabular-nums">
                    {clockAt(windowEnd - slotIntervalMinutes)}
                  </b>{" "}
                  — <b className="tabular-nums">{bookable} min</b>. Stat će samo
                  usluge koje traju toliko ili kraće.
                </>
              ) : (
                <>
                  Razmak se primjenjuje na oba ruba, pa od {phases.unattended}{" "}
                  min ne ostaje ništa iskoristivo. Produljite međutermin na
                  najmanje {2 * slotIntervalMinutes + 5} min ili smanjite razmak
                  početaka u postavkama lokacije.
                </>
              )}
            </div>
          )}

          {futureAppointmentCount > 0 && (
            <label className="flex items-start gap-2.5 rounded-lg border bg-background px-3 py-2.5 text-xs leading-5">
              <input
                type="checkbox"
                className="mt-0.5 size-3.5 shrink-0 accent-current"
                checked={applyToFutureAppointments}
                onChange={(event) =>
                  onApplyToFutureAppointmentsChange(event.target.checked)
                }
              />
              <span>
                <b>
                  Primijeni i na {futureAppointmentCount} već zakazanih termina.
                </b>{" "}
                <span className="text-muted-foreground">
                  Termini klijenata ostaju nepromijenjeni — mijenja se samo
                  koliko djelatnik ostaje zauzet. Prošli termini se ne diraju.
                </span>
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
