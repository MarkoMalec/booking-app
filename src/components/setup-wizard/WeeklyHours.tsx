"use client";

import { CopyPlus } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { DAY_NAMES, type DayHours } from "~/lib/setup-wizard/week";
import { cn } from "~/lib/utils";

/**
 * One week of open/closed rows, shared by the location's working hours and by
 * each worker's shift.
 *
 * The whole guide leans on this control, so it is deliberately the plainest
 * thing that can express a week: a switch that says a word rather than only a
 * colour, two native time fields, and rows tall enough to hit on a phone
 * without aiming. Monday first, because that is where a Croatian week starts.
 */
export function WeeklyHours({
  week,
  onChange,
  openLabel = "Radimo",
  closedLabel = "Zatvoreno",
  disabled = false,
}: {
  week: DayHours[];
  onChange: (week: DayHours[]) => void;
  openLabel?: string;
  closedLabel?: string;
  disabled?: boolean;
}) {
  const update = (dayOfWeek: number, patch: Partial<DayHours>) =>
    onChange(
      week.map((day) =>
        day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day,
      ),
    );

  /** "Apply to every day" copies from the first day that is open. */
  const template = week.find((day) => !day.isClosed) ?? null;
  const applyToAll = () => {
    if (!template) return;
    onChange(
      week.map((day) =>
        day.isClosed
          ? day
          : { ...day, opensAt: template.opensAt, closesAt: template.closesAt },
      ),
    );
  };

  return (
    <div className="space-y-3">
      <ul className="divide-y overflow-hidden rounded-xl border">
        {week.map((day) => (
          <li
            key={day.dayOfWeek}
            className={cn(
              "flex flex-col gap-3 px-4 py-3 transition-colors sm:flex-row sm:items-center sm:gap-4",
              day.isClosed ? "bg-muted/30" : "bg-background",
            )}
          >
            <span className="w-32 shrink-0 font-medium">
              {DAY_NAMES[day.dayOfWeek]}
            </span>

            <label className="flex shrink-0 cursor-pointer items-center gap-2.5">
              <Switch
                checked={!day.isClosed}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  update(day.dayOfWeek, { isClosed: !checked })
                }
                aria-label={`${DAY_NAMES[day.dayOfWeek]} — ${day.isClosed ? closedLabel : openLabel}`}
              />
              <span
                className={cn(
                  "w-24 text-sm font-medium",
                  day.isClosed ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {day.isClosed ? closedLabel : openLabel}
              </span>
            </label>

            {day.isClosed ? (
              <span className="text-sm text-muted-foreground sm:ml-auto">
                —
              </span>
            ) : (
              <div className="flex items-center gap-2 sm:ml-auto">
                <TimeField
                  label={`${DAY_NAMES[day.dayOfWeek]} od`}
                  value={day.opensAt}
                  disabled={disabled}
                  onChange={(opensAt) => update(day.dayOfWeek, { opensAt })}
                />
                <span className="text-sm text-muted-foreground">do</span>
                <TimeField
                  label={`${DAY_NAMES[day.dayOfWeek]} do`}
                  value={day.closesAt}
                  disabled={disabled}
                  invalid={day.opensAt >= day.closesAt}
                  onChange={(closesAt) => update(day.dayOfWeek, { closesAt })}
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      {template && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={applyToAll}
          disabled={disabled}
          className="text-muted-foreground"
        >
          <CopyPlus className="size-4" />
          Primijeni {template.opensAt}–{template.closesAt} na sve radne dane
        </Button>
      )}
    </div>
  );
}

function TimeField({
  label,
  value,
  onChange,
  disabled,
  invalid,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  return (
    <input
      type="time"
      step={300}
      aria-label={label}
      aria-invalid={invalid ? true : undefined}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "h-11 w-[7.5rem] rounded-lg border bg-background px-3 text-base tabular-nums shadow-sm transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        invalid && "border-destructive text-destructive",
      )}
    />
  );
}
