"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";

export function LabeledInput({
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

export type DateRange = { startsAt: string; endsAt: string; reason: string };

export function toLocalInput(value: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function toInstant(value: string): string {
  return new Date(value).toISOString();
}

export function DateRanges({
  ranges,
  onChange,
  addLabel,
  emptyLabel,
}: {
  ranges: DateRange[];
  onChange: (ranges: DateRange[]) => void;
  addLabel: string;
  emptyLabel: string;
}) {
  return (
    <div className="space-y-2">
      {ranges.length === 0 && (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      )}
      {ranges.map((range, index) => (
        <div
          key={index}
          className="grid min-w-0 gap-2 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:border-0 lg:p-0"
        >
          <Input
            type="datetime-local"
            aria-label="Početak"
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
            aria-label="Kraj"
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
