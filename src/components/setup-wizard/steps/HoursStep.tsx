"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  DAY_NAMES,
  normalizeWeek,
  weekHasError,
  type DayHours,
} from "~/lib/setup-wizard/week";
import { WeeklyHours } from "../WeeklyHours";
import { SaveButton, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardStepProps } from "../types";

/**
 * Working hours for the location.
 *
 * Saved through `/api/admin/scheduling/settings`, the same endpoint the
 * Postavke page uses. Everything that page can set and this step deliberately
 * does not — booking horizon, lead time, waiting list — travels along
 * untouched in `schedulingBase`, so passing through the guide never silently
 * resets a setting the owner has already tuned.
 */
export function HoursStep({ data, done, onSaved }: WizardStepProps) {
  const [week, setWeek] = useState<DayHours[]>(() =>
    normalizeWeek(data.openingHours),
  );
  const [saving, setSaving] = useState(false);
  const error = weekHasError(week);

  const save = async () => {
    if (error) {
      toast.error(error);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/scheduling/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data.schedulingBase,
          openingHours: week.map(
            ({ dayOfWeek, opensAt, closesAt, isClosed }) => ({
              dayOfWeek,
              opensAt,
              closesAt,
              isClosed,
            }),
          ),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Radno vrijeme je spremljeno.");
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const openDays = week.filter((day) => !day.isClosed);

  return (
    <div className="space-y-6">
      <StepStateBanner
        done={done}
        doneLabel={summarizeWeek(data.openingHours)}
        openLabel="Radno vrijeme još nije postavljeno, pa klijenti ne mogu vidjeti nijedan slobodan termin."
      />

      <WeeklyHours week={week} onChange={setWeek} disabled={saving} />

      <StepHint>
        Pauze i godišnji odmori ne unose se ovdje — njih postavljate po
        djelatniku, kad god zatrebaju.
      </StepHint>

      <div className="flex flex-wrap items-center gap-3">
        <SaveButton saving={saving} onClick={save}>
          Spremi radno vrijeme
        </SaveButton>
        <span className="text-sm text-muted-foreground">
          {error ??
            `Radite ${openDays.length} ${openDays.length === 1 ? "dan" : "dana"} u tjednu.`}
        </span>
      </div>
    </div>
  );
}

/** "Radite ponedjeljkom, utorkom… od 09:00 do 17:00" in one readable line. */
function summarizeWeek(hours: DayHours[]): string {
  const open = normalizeWeek(hours).filter((day) => !day.isClosed);
  if (!open.length) return "Radno vrijeme je spremljeno.";
  const sameTimes = open.every(
    (day) =>
      day.opensAt === open[0]!.opensAt && day.closesAt === open[0]!.closesAt,
  );
  const days = open.map((day) => DAY_NAMES[day.dayOfWeek]).join(", ");
  return sameTimes
    ? `Otvoreni ste: ${days} — ${open[0]!.opensAt}–${open[0]!.closesAt}.`
    : `Otvoreni ste: ${days}.`;
}
