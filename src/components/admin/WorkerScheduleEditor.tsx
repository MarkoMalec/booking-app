"use client";

import { cn } from "~/lib/utils";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Coffee,
  Copy,
  LoaderCircle,
  Plus,
  Repeat2,
  Save,
  Trash2,
  Umbrella,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Separator } from "~/components/ui/separator";
import { Switch } from "~/components/ui/switch";
import {
  effectiveShiftRange,
  formatHours,
  isShiftClipped,
  openingHourForDay,
  rangeMinutes,
  type OpeningHour,
} from "~/lib/scheduling/effectiveShift";

/** Stable empty default so the memo below is not invalidated every render. */
const NO_OPENING_HOURS: OpeningHour[] = [];

const DAYS = [
  { id: 1, short: "Pon", label: "Ponedjeljak" },
  { id: 2, short: "Uto", label: "Utorak" },
  { id: 3, short: "Sri", label: "Srijeda" },
  { id: 4, short: "Čet", label: "Četvrtak" },
  { id: 5, short: "Pet", label: "Petak" },
  { id: 6, short: "Sub", label: "Subota" },
  { id: 0, short: "Ned", label: "Nedjelja" },
] as const;

type ClockRange = {
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
  shiftPresetId?: number | null;
  effectiveFrom?: string;
  effectiveTo?: string;
  recurrenceKind?: "WEEKLY" | "DAILY";
  recurrenceInterval?: number;
  recurrenceAnchor?: string;
};
type WorkerBreak = ClockRange & { label: string };
type WorkerException = {
  type: "VACATION" | "SICKNESS" | "TIME_OFF" | "TRAINING";
  startsAt: string;
  endsAt: string;
  reason: string;
};

export type WorkerScheduleValue = {
  id: number;
  name: string;
  shifts: ClockRange[];
  breaks: WorkerBreak[];
  exceptions: WorkerException[];
};

function cloneSchedule(value: WorkerScheduleValue): WorkerScheduleValue {
  return {
    ...value,
    shifts: value.shifts.map((entry) => ({ ...entry })),
    breaks: value.breaks.map((entry) => ({ ...entry })),
    exceptions: value.exceptions.map((entry) => ({ ...entry })),
  };
}

function toLocalInput(value: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function newException(): WorkerException {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 8 * 60 * 60_000);
  return {
    type: "VACATION",
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    reason: "",
  };
}

function addMinutes(time: string, minutes: number): string {
  const [hours = 0, currentMinutes = 0] = time.split(":").map(Number);
  const total = Math.min(hours * 60 + currentMinutes + minutes, 23 * 60 + 55);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function scheduleDateToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function nullableScheduleDate(value: string | undefined): string | null {
  return value?.trim() ? value : null;
}

function baseShift(
  dayOfWeek: number,
  startsAt = "09:00",
  endsAt = "17:00",
): ClockRange {
  return {
    dayOfWeek,
    startsAt,
    endsAt,
    shiftPresetId: null,
    effectiveFrom: "",
    effectiveTo: "",
    recurrenceKind: "WEEKLY",
    recurrenceInterval: 1,
    recurrenceAnchor: "",
  };
}

function nextShift(dayOfWeek: number, shifts: ClockRange[]): ClockRange {
  const previousEnd = shifts.at(-1)?.endsAt;
  if (!previousEnd) {
    return baseShift(dayOfWeek);
  }
  const startsAt = addMinutes(previousEnd, 60);
  if (startsAt >= "23:55") {
    return baseShift(dayOfWeek);
  }
  return baseShift(dayOfWeek, startsAt, addMinutes(startsAt, 4 * 60));
}

function isInvalidShift(shift: ClockRange): boolean {
  return (
    shift.startsAt >= shift.endsAt ||
    Boolean(
      shift.effectiveFrom &&
      shift.effectiveTo &&
      shift.effectiveFrom > shift.effectiveTo,
    ) ||
    (shift.recurrenceKind === "DAILY" && !shift.recurrenceAnchor) ||
    (shift.recurrenceInterval ?? 1) < 1
  );
}

function isInvalidException(exception: WorkerException): boolean {
  const startsAt = new Date(exception.startsAt);
  const endsAt = new Date(exception.endsAt);
  return (
    !exception.startsAt ||
    !exception.endsAt ||
    Number.isNaN(startsAt.getTime()) ||
    Number.isNaN(endsAt.getTime()) ||
    startsAt >= endsAt
  );
}

export function WorkerScheduleEditor({
  initialWorker,
  locationId,
  plannerHref,
  plannerManaged = false,
  openingHours = NO_OPENING_HOURS,
}: {
  initialWorker: WorkerScheduleValue;
  /** Which location's schedule this is; needed in "Sve lokacije". */
  locationId: string;
  /** The shift planner of that location. */
  plannerHref: string;
  plannerManaged?: boolean;
  /** Location opening hours; shifts are shown clipped to them. */
  openingHours?: OpeningHour[];
}) {
  const [worker, setWorker] = useState(() => cloneSchedule(initialWorker));
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify(initialWorker),
  );
  const [saving, setSaving] = useState(false);
  const hasChanges = JSON.stringify(worker) !== savedSnapshot;
  const hasInvalidRanges =
    (!plannerManaged && worker.shifts.some(isInvalidShift)) ||
    worker.breaks.some((entry) => entry.startsAt >= entry.endsAt) ||
    worker.exceptions.some(isInvalidException);
  const totals = useMemo(
    () => ({
      workingDays: new Set(worker.shifts.map((entry) => entry.dayOfWeek)).size,
      shifts: worker.shifts.length,
      breaks: worker.breaks.length,
    }),
    [worker.breaks, worker.shifts],
  );
  /**
   * The overview and its hours total both read the effective shift — the part
   * of the rule that falls inside the location's opening hours — so a Saturday
   * template of 08:00–14:00 at a location that opens at 09:00 is reported as
   * six hours, never seven.
   */
  const effectiveWeek = useMemo(() => {
    const today = scheduleDateToday();
    const byDay = new Map<
      number,
      {
        shift: ClockRange;
        effective: { startsAt: string; endsAt: string } | null;
        clipped: boolean;
      }[]
    >();
    let totalMinutes = 0;
    for (const shift of [...worker.shifts].sort((left, right) =>
      left.startsAt.localeCompare(right.startsAt),
    )) {
      // Rules that have already run out are history, not this week's schedule.
      if (shift.effectiveTo && shift.effectiveTo < today) continue;
      const effective = effectiveShiftRange(
        shift,
        openingHourForDay(openingHours, shift.dayOfWeek),
      );
      const clipped = isShiftClipped(shift, effective);
      if (effective) totalMinutes += rangeMinutes(effective);
      const entries = byDay.get(shift.dayOfWeek) ?? [];
      entries.push({ shift, effective, clipped });
      byDay.set(shift.dayOfWeek, entries);
    }
    return { byDay, totalMinutes };
  }, [openingHours, worker.shifts]);

  const updateDay = (
    dayOfWeek: number,
    update: (day: { shifts: ClockRange[]; breaks: WorkerBreak[] }) => {
      shifts: ClockRange[];
      breaks: WorkerBreak[];
    },
  ) => {
    setWorker((current) => {
      const next = update({
        shifts: current.shifts.filter((entry) => entry.dayOfWeek === dayOfWeek),
        breaks: current.breaks.filter((entry) => entry.dayOfWeek === dayOfWeek),
      });
      return {
        ...current,
        shifts: [
          ...current.shifts.filter((entry) => entry.dayOfWeek !== dayOfWeek),
          ...next.shifts,
        ],
        breaks: [
          ...current.breaks.filter((entry) => entry.dayOfWeek !== dayOfWeek),
          ...next.breaks,
        ],
      };
    });
  };

  const copyMondayToWeekdays = () => {
    const mondayShifts = worker.shifts.filter(
      (entry) =>
        entry.dayOfWeek === 1 &&
        (entry.recurrenceKind ?? "WEEKLY") === "WEEKLY",
    );
    const mondayBreaks = worker.breaks.filter((entry) => entry.dayOfWeek === 1);
    if (!mondayShifts.length) {
      toast.error("Prvo postavite smjenu za ponedjeljak.");
      return;
    }
    setWorker((current) => ({
      ...current,
      shifts: [
        ...current.shifts.filter(
          (entry) =>
            ![2, 3, 4, 5].includes(entry.dayOfWeek) ||
            entry.recurrenceKind === "DAILY",
        ),
        ...[2, 3, 4, 5].flatMap((dayOfWeek) =>
          mondayShifts.map((entry) => ({ ...entry, dayOfWeek })),
        ),
      ],
      breaks: [
        ...current.breaks.filter(
          (entry) => ![2, 3, 4, 5].includes(entry.dayOfWeek),
        ),
        ...[2, 3, 4, 5].flatMap((dayOfWeek) =>
          mondayBreaks.map((entry) => ({ ...entry, dayOfWeek })),
        ),
      ],
    }));
    toast.success("Ponedjeljak je primijenjen na utorak–petak.");
  };

  const save = async () => {
    if (hasInvalidRanges) {
      toast.error("Ispravite označene vremenske raspone prije spremanja.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        `/api/admin/scheduling/workers/${worker.id}?locationId=${locationId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(!plannerManaged
              ? {
                  shifts: worker.shifts.map((shift) => ({
                    ...shift,
                    shiftPresetId: shift.shiftPresetId ?? null,
                    effectiveFrom: nullableScheduleDate(shift.effectiveFrom),
                    effectiveTo: nullableScheduleDate(shift.effectiveTo),
                    recurrenceKind: shift.recurrenceKind ?? "WEEKLY",
                    recurrenceInterval: shift.recurrenceInterval ?? 1,
                    recurrenceAnchor: nullableScheduleDate(
                      shift.recurrenceAnchor,
                    ),
                  })),
                }
              : {}),
            breaks: worker.breaks,
            exceptions: worker.exceptions.map((exception) => ({
              ...exception,
              startsAt: new Date(exception.startsAt).toISOString(),
              endsAt: new Date(exception.endsAt).toISOString(),
            })),
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Spremanje rasporeda nije uspjelo.");
      }
      setSavedSnapshot(JSON.stringify(worker));
      toast.success("Raspored djelatnika je spremljen.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Spremanje rasporeda nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (plannerManaged) {
    return (
      <div className="space-y-5">
        <section className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-black/5 dark:ring-white/10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary">
                <CalendarClock className="size-5" />
              </div>
              <div>
                <p className="font-semibold">Smjene se uređuju u planeru</p>
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                  Ovdje je pregled. Promjena u planeru odmah određuje kada je
                  djelatnik dostupan za rezervacije.
                </p>
              </div>
            </div>
            <Button
              className="w-full shrink-0 sm:w-auto"
              render={<Link href={`${plannerHref}?workerId=${worker.id}`} />}
              nativeButton={false}
            >
              Otvori planer <ArrowRight />
            </Button>
          </div>
        </section>

        <section className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-black/5 dark:ring-white/10">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-semibold">Pregled rasporeda</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Aktivna i ponavljajuća pravila za ovu lokaciju, skraćena na
                radno vrijeme lokacije.
              </p>
            </div>
            <div className="shrink-0 rounded-lg bg-muted/60 px-3 py-2 text-right">
              <p className="text-xs text-muted-foreground">Tjedno efektivno</p>
              <p className="text-lg leading-tight font-semibold">
                {formatHours(effectiveWeek.totalMinutes)}
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {DAYS.map((day) => {
              const entries = effectiveWeek.byDay.get(day.id) ?? [];
              return (
                <div key={day.id} className="rounded-xl bg-muted/45 p-3">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {day.label}
                  </p>
                  {entries.length ? (
                    <div className="mt-2 space-y-1">
                      {entries.map((entry, index) => (
                        <div key={`${entry.shift.startsAt}-${index}`}>
                          {entry.effective ? (
                            <p className="text-sm font-medium">
                              {entry.effective.startsAt}–
                              {entry.effective.endsAt}
                            </p>
                          ) : (
                            <p className="text-sm font-medium text-destructive">
                              izvan radnog vremena
                            </p>
                          )}
                          {entry.clipped && (
                            <p className="text-[11px] text-muted-foreground">
                              predložak {entry.shift.startsAt}–
                              {entry.shift.endsAt}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">—</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <DefaultBreakEditor
          breaks={worker.breaks}
          onChange={(breaks) =>
            setWorker((current) => ({ ...current, breaks }))
          }
        />

        <AbsenceEditor
          exceptions={worker.exceptions}
          onChange={(exceptions) =>
            setWorker((current) => ({ ...current, exceptions }))
          }
        />

        <div
          className={cn(
            "sticky bottom-[calc(1rem+var(--island-space))] z-10 flex flex-col gap-3 rounded-xl bg-background/95 p-3 shadow-lg ring-1 ring-black/5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4 dark:ring-white/10",
            !hasChanges && !hasInvalidRanges && "max-lg:static",
          )}
        >
          <p className="text-sm text-muted-foreground sm:pl-2">
            {hasInvalidRanges
              ? "Neki vremenski rasponi nisu ispravni."
              : hasChanges
                ? "Imate nespremljene promjene."
                : "Sve promjene su spremljene."}
          </p>
          <Button
            type="button"
            className="w-full sm:w-auto"
            onClick={save}
            disabled={saving || !hasChanges || hasInvalidRanges}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            Spremi dostupnost
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-primary/20 bg-linear-to-br from-primary/5 via-card to-card shadow-xs">
        <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <p className="font-semibold">Tjedni raspored</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {totals.workingDays} radnih dana · {totals.shifts} smjena ·{" "}
                {totals.breaks} pauza
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full shrink-0 sm:w-auto"
            onClick={copyMondayToWeekdays}
          >
            <Copy className="size-4" />
            Primijeni ponedjeljak na uto–pet
          </Button>
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        {DAYS.map((day) => {
          const shifts = worker.shifts
            .filter((entry) => entry.dayOfWeek === day.id)
            .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
          const breaks = worker.breaks
            .filter((entry) => entry.dayOfWeek === day.id)
            .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
          return (
            <DayScheduleCard
              key={day.id}
              day={day}
              shifts={shifts}
              breaks={breaks}
              onChange={(next) => updateDay(day.id, () => next)}
            />
          );
        })}
      </div>

      <AbsenceEditor
        exceptions={worker.exceptions}
        onChange={(exceptions) =>
          setWorker((current) => ({ ...current, exceptions }))
        }
      />

      <div
        className={cn(
          "sticky bottom-[calc(1rem+var(--island-space))] z-10 flex items-center justify-between gap-4 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur-sm",
          !hasChanges && !hasInvalidRanges && "max-lg:static",
        )}
      >
        <p className="pl-2 text-sm text-muted-foreground">
          {hasInvalidRanges
            ? "Neki vremenski rasponi nisu ispravni."
            : hasChanges
              ? "Imate nespremljene promjene."
              : "Sve promjene su spremljene."}
        </p>
        <Button
          type="button"
          onClick={save}
          disabled={saving || !hasChanges || hasInvalidRanges}
        >
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          Spremi raspored
        </Button>
      </div>
    </div>
  );
}

function DefaultBreakEditor({
  breaks,
  onChange,
}: {
  breaks: WorkerBreak[];
  onChange: (breaks: WorkerBreak[]) => void;
}) {
  const update = (
    dayOfWeek: number,
    index: number,
    change: Partial<WorkerBreak>,
  ) => {
    let currentIndex = -1;
    onChange(
      breaks.map((entry) => {
        if (entry.dayOfWeek !== dayOfWeek) return entry;
        currentIndex += 1;
        return currentIndex === index ? { ...entry, ...change } : entry;
      }),
    );
  };

  const remove = (dayOfWeek: number, index: number) => {
    let currentIndex = -1;
    onChange(
      breaks.filter((entry) => {
        if (entry.dayOfWeek !== dayOfWeek) return true;
        currentIndex += 1;
        return currentIndex !== index;
      }),
    );
  };

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Coffee className="size-5 text-primary" /> Uobičajene pauze
        </CardTitle>
        <CardDescription>
          Primjenjuju se kada smjena u planeru koristi opciju “Uobičajena
          pauza”. Svaku smjenu možete posebno prilagoditi u planeru.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {DAYS.map((day) => {
          const dayBreaks = breaks.filter(
            (entry) => entry.dayOfWeek === day.id,
          );
          return (
            <div
              key={day.id}
              className="flex min-w-0 flex-col gap-3 rounded-xl px-3 py-3 even:bg-muted/35 md:flex-row md:items-center"
            >
              <div className="w-28 shrink-0">
                <p className="text-sm font-medium">{day.label}</p>
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                {dayBreaks.map((entry, index) => (
                  <div
                    key={`${entry.startsAt}-${entry.endsAt}-${index}`}
                    className="flex items-center gap-2 rounded-lg bg-background p-1 shadow-xs"
                  >
                    <Input
                      className="h-8 w-28"
                      type="time"
                      aria-label={`${day.label} početak pauze`}
                      value={entry.startsAt}
                      onChange={(event) =>
                        update(day.id, index, { startsAt: event.target.value })
                      }
                    />
                    <span className="text-muted-foreground">–</span>
                    <Input
                      className="h-8 w-28"
                      type="time"
                      aria-label={`${day.label} kraj pauze`}
                      value={entry.endsAt}
                      onChange={(event) =>
                        update(day.id, index, { endsAt: event.target.value })
                      }
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label={`Ukloni pauzu za ${day.label}`}
                      onClick={() => remove(day.id, index)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
                {dayBreaks.length === 0 && (
                  <span className="self-center text-sm text-muted-foreground">
                    Bez zadane pauze
                  </span>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={dayBreaks.length >= 4}
                onClick={() =>
                  onChange([
                    ...breaks,
                    {
                      dayOfWeek: day.id,
                      startsAt: "12:00",
                      endsAt: "12:30",
                      label: "Pauza",
                    },
                  ])
                }
              >
                <Plus /> Dodaj
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function DayScheduleCard({
  day,
  shifts,
  breaks,
  onChange,
}: {
  day: (typeof DAYS)[number];
  shifts: ClockRange[];
  breaks: WorkerBreak[];
  onChange: (value: { shifts: ClockRange[]; breaks: WorkerBreak[] }) => void;
}) {
  const enabled = shifts.length > 0;
  const toggleDay = (checked: boolean) => {
    onChange(
      checked
        ? {
            shifts: [baseShift(day.id)],
            breaks: [],
          }
        : { shifts: [], breaks: [] },
    );
  };
  const updateShift = (index: number, change: Partial<ClockRange>) =>
    onChange({
      shifts: shifts.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...change } : entry,
      ),
      breaks,
    });
  const updateBreak = (index: number, change: Partial<WorkerBreak>) =>
    onChange({
      shifts,
      breaks: breaks.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...change } : entry,
      ),
    });

  return (
    <Card
      className={
        enabled ? "border-primary/30 shadow-xs" : "bg-muted/20 shadow-none"
      }
    >
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={
                enabled
                  ? "flex size-10 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
                  : "flex size-10 items-center justify-center rounded-xl bg-muted text-sm font-semibold text-muted-foreground"
              }
            >
              {day.short}
            </div>
            <div>
              <CardTitle className="text-base">{day.label}</CardTitle>
              <CardDescription>
                {enabled
                  ? `${shifts.length} ${shifts.length === 1 ? "smjena" : "smjene"}`
                  : "Neradni dan"}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Label
              htmlFor={`day-${day.id}`}
              className="text-xs text-muted-foreground"
            >
              {enabled ? "Radi" : "Ne radi"}
            </Label>
            <Switch
              id={`day-${day.id}`}
              checked={enabled}
              onCheckedChange={toggleDay}
            />
          </div>
        </div>
      </CardHeader>
      {enabled && (
        <CardContent className="space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Smjene</Label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  onChange({
                    shifts: [...shifts, nextShift(day.id, shifts)],
                    breaks,
                  })
                }
              >
                <Plus className="size-4" />
                Dodaj smjenu
              </Button>
            </div>
            {shifts.map((shift, index) => (
              <div
                key={`${shift.startsAt}-${index}`}
                className={`space-y-3 rounded-xl border bg-background p-3 ${isInvalidShift(shift) ? "border-destructive/60" : ""}`}
              >
                <TimeRangeRow
                  compact
                  label={`Smjena ${index + 1}`}
                  range={shift}
                  onChange={(change) => updateShift(index, change)}
                  onRemove={() => {
                    const nextShifts = shifts.filter(
                      (_, entryIndex) => entryIndex !== index,
                    );
                    onChange({
                      shifts: nextShifts,
                      breaks: nextShifts.length ? breaks : [],
                    });
                  }}
                />
                <ShiftRecurrenceEditor
                  value={shift}
                  onChange={(change) => updateShift(index, change)}
                />
              </div>
            ))}
          </div>
          <Separator />
          <div className="space-y-3 rounded-xl bg-muted/40 p-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="flex items-center gap-2">
                  <Coffee className="size-4 text-primary" />
                  Pauze
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pauze se oduzimaju od dostupnosti tog dana.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange({
                    shifts,
                    breaks: [
                      ...breaks,
                      {
                        dayOfWeek: day.id,
                        startsAt: "12:00",
                        endsAt: "12:30",
                        label: "Pauza",
                      },
                    ],
                  })
                }
              >
                <Plus className="size-4" />
                Dodaj
              </Button>
            </div>
            {breaks.length === 0 ? (
              <p className="rounded-lg border border-dashed bg-background/60 px-3 py-4 text-center text-xs text-muted-foreground">
                Nema pauza za ovaj dan.
              </p>
            ) : (
              breaks.map((entry, index) => (
                <div
                  key={`${entry.startsAt}-${index}`}
                  className="space-y-2 rounded-lg border bg-background p-3"
                >
                  <Input
                    aria-label="Naziv pauze"
                    value={entry.label}
                    placeholder="Naziv pauze"
                    onChange={(event) =>
                      updateBreak(index, { label: event.target.value })
                    }
                  />
                  <TimeRangeRow
                    compact
                    label={`Pauza ${index + 1}`}
                    range={entry}
                    onChange={(change) => updateBreak(index, change)}
                    onRemove={() =>
                      onChange({
                        shifts,
                        breaks: breaks.filter(
                          (_, entryIndex) => entryIndex !== index,
                        ),
                      })
                    }
                  />
                </div>
              ))
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function ShiftRecurrenceEditor({
  value,
  onChange,
}: {
  value: ClockRange;
  onChange: (change: Partial<ClockRange>) => void;
}) {
  const kind = value.recurrenceKind ?? "WEEKLY";
  const interval = value.recurrenceInterval ?? 1;
  const invalidDates = Boolean(
    value.effectiveFrom &&
    value.effectiveTo &&
    value.effectiveFrom > value.effectiveTo,
  );
  return (
    <div className="space-y-3 rounded-lg bg-muted/40 p-3">
      <div className="flex items-center gap-2 text-xs font-medium">
        <Repeat2 className="size-3.5 text-primary" />
        Ponavljanje i razdoblje
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">
            Ponavlja se
          </Label>
          <Select
            value={kind}
            onValueChange={(recurrenceKind: "WEEKLY" | "DAILY") => {
              const anchor = value.recurrenceAnchor?.trim()
                ? value.recurrenceAnchor
                : value.effectiveFrom?.trim()
                  ? value.effectiveFrom
                  : scheduleDateToday();
              onChange(
                recurrenceKind === "DAILY"
                  ? {
                      recurrenceKind,
                      recurrenceAnchor: anchor,
                      effectiveFrom: value.effectiveFrom?.trim()
                        ? value.effectiveFrom
                        : anchor,
                    }
                  : { recurrenceKind },
              );
            }}
            items={[
              { value: "WEEKLY", label: <>Tjedno, na ovaj dan</> },
              { value: "DAILY", label: <>Svaki broj dana</> },
            ]}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="WEEKLY">Tjedno, na ovaj dan</SelectItem>
              <SelectItem value="DAILY">Svaki broj dana</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">
            {kind === "WEEKLY" ? "Svakih koliko tjedana" : "Svakih koliko dana"}
          </Label>
          <Input
            type="number"
            min={1}
            max={kind === "WEEKLY" ? 52 : 365}
            value={interval}
            onChange={(event) =>
              onChange({
                recurrenceInterval: Math.max(1, Number(event.target.value)),
                ...(Number(event.target.value) > 1 && !value.recurrenceAnchor
                  ? {
                      recurrenceAnchor: value.effectiveFrom?.trim()
                        ? value.effectiveFrom
                        : scheduleDateToday(),
                    }
                  : {}),
              })
            }
          />
        </div>
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">
            Vrijedi od
          </Label>
          <Input
            type="date"
            value={value.effectiveFrom ?? ""}
            onChange={(event) =>
              onChange({
                effectiveFrom: event.target.value,
                ...(!value.recurrenceAnchor || interval > 1
                  ? { recurrenceAnchor: event.target.value }
                  : {}),
              })
            }
          />
        </div>
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">
            Vrijedi do
          </Label>
          <Input
            type="date"
            value={value.effectiveTo ?? ""}
            min={value.effectiveFrom?.trim() ? value.effectiveFrom : undefined}
            onChange={(event) => onChange({ effectiveTo: event.target.value })}
          />
        </div>
      </div>
      {kind === "DAILY" && (
        <p className="text-xs text-muted-foreground">
          Dnevni obrazac koristi datum „vrijedi od” kao početnu točku i nije
          vezan samo uz ovaj dan u tjednu.
        </p>
      )}
      {invalidDates && (
        <p className="text-xs text-destructive">
          Završni datum mora biti nakon početnog datuma.
        </p>
      )}
    </div>
  );
}

function TimeRangeRow({
  label,
  range,
  compact = false,
  onChange,
  onRemove,
}: {
  label: string;
  range: ClockRange;
  compact?: boolean;
  onChange: (change: Partial<ClockRange>) => void;
  onRemove: () => void;
}) {
  const invalid = range.startsAt >= range.endsAt;
  return (
    <div
      className={
        compact
          ? "grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
          : `grid items-end gap-2 rounded-lg border bg-background p-3 sm:grid-cols-[100px_1fr_24px_1fr_auto] ${invalid ? "border-destructive/60" : ""}`
      }
    >
      {!compact && (
        <span className="self-center text-sm font-medium">{label}</span>
      )}
      <TimeInput
        label="Od"
        value={range.startsAt}
        onChange={(startsAt) => onChange({ startsAt })}
      />
      {!compact && (
        <span className="hidden self-center text-center text-muted-foreground sm:block">
          –
        </span>
      )}
      <TimeInput
        label="Do"
        value={range.endsAt}
        onChange={(endsAt) => onChange({ endsAt })}
      />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="text-muted-foreground hover:text-destructive"
        aria-label={`Ukloni ${label.toLowerCase()}`}
        onClick={onRemove}
      >
        <Trash2 className="size-4" />
      </Button>
      {invalid && (
        <p
          className={`text-xs text-destructive ${compact ? "sm:col-span-3" : "sm:col-span-5"}`}
        >
          Vrijeme završetka mora biti nakon početka.
        </p>
      )}
    </div>
  );
}

function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label className="mb-1.5 block text-xs text-muted-foreground">
        {label}
      </Label>
      <Input
        type="time"
        step={300}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="font-medium tabular-nums"
      />
    </div>
  );
}

function AbsenceEditor({
  exceptions,
  onChange,
}: {
  exceptions: WorkerException[];
  onChange: (value: WorkerException[]) => void;
}) {
  const update = (index: number, change: Partial<WorkerException>) =>
    onChange(
      exceptions.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...change } : entry,
      ),
    );
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary">
              <Umbrella className="size-5" />
            </div>
            <div>
              <CardTitle>Odsutnosti</CardTitle>
              <CardDescription className="mt-1">
                Datumski rasponi za godišnji odmor, bolovanje, slobodno vrijeme
                ili edukaciju.
              </CardDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full shrink-0 sm:w-auto"
            onClick={() => onChange([...exceptions, newException()])}
          >
            <Plus />
            Dodaj odsutnost
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {exceptions.length === 0 ? (
          <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
            Nema evidentiranih odsutnosti.
          </div>
        ) : (
          <div className="space-y-3">
            {exceptions.map((exception, index) => (
              <div
                key={index}
                className={`grid min-w-0 gap-3 rounded-xl border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-[170px_1fr_1fr_1fr_auto] ${isInvalidException(exception) ? "border-destructive/60" : ""}`}
              >
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">
                    Vrsta
                  </Label>
                  <Select
                    value={exception.type}
                    onValueChange={(type: WorkerException["type"]) =>
                      update(index, { type })
                    }
                    items={[
                      { value: "VACATION", label: <>Godišnji odmor</> },
                      { value: "SICKNESS", label: <>Bolovanje</> },
                      { value: "TIME_OFF", label: <>Slobodno</> },
                      { value: "TRAINING", label: <>Edukacija</> },
                    ]}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="VACATION">Godišnji odmor</SelectItem>
                      <SelectItem value="SICKNESS">Bolovanje</SelectItem>
                      <SelectItem value="TIME_OFF">Slobodno</SelectItem>
                      <SelectItem value="TRAINING">Edukacija</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DateTimeInput
                  label="Od"
                  value={exception.startsAt}
                  onChange={(startsAt) => update(index, { startsAt })}
                />
                <DateTimeInput
                  label="Do"
                  value={exception.endsAt}
                  onChange={(endsAt) => update(index, { endsAt })}
                />
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">
                    Napomena
                  </Label>
                  <Input
                    value={exception.reason}
                    placeholder="Opcionalno"
                    onChange={(event) =>
                      update(index, { reason: event.target.value })
                    }
                  />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="justify-self-end text-muted-foreground hover:text-destructive sm:col-span-2 sm:self-end lg:col-span-1"
                  aria-label="Ukloni odsutnost"
                  onClick={() =>
                    onChange(
                      exceptions.filter(
                        (_, entryIndex) => entryIndex !== index,
                      ),
                    )
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
                {isInvalidException(exception) && (
                  <p className="text-xs text-destructive sm:col-span-2 lg:col-span-5">
                    Završetak odsutnosti mora biti nakon početka.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DateTimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label className="mb-1.5 block text-xs text-muted-foreground">
        {label}
      </Label>
      <Input
        type="datetime-local"
        value={toLocalInput(value)}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
