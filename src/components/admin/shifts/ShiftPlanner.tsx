"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DragDropProvider, useDraggable, useDroppable } from "@dnd-kit/react";
import {
  Archive,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  GripVertical,
  LoaderCircle,
  Pencil,
  Plus,
  Repeat2,
  Save,
  Settings2,
  Sparkles,
  Trash2,
  UsersRound,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import {
  effectiveShiftRange,
  isShiftClipped,
  openingHourForDay,
  type OpeningHour,
} from "~/lib/scheduling/effectiveShift";
import {
  effectiveShiftRulesForDate,
  formatScheduleDate,
  isShiftActiveOnDate,
  weekdayForScheduleDate,
} from "~/lib/scheduling/shiftRecurrence";
import { normalizeHexColor } from "~/lib/colors";
import { cn } from "~/lib/utils";
import type { ShiftPlannerData } from "~/lib/scheduling/planner";

const DAY_MS = 86_400_000;
const WEEKDAYS = [
  { id: 1, short: "Pon" },
  { id: 2, short: "Uto" },
  { id: 3, short: "Sri" },
  { id: 4, short: "Čet" },
  { id: 5, short: "Pet" },
  { id: 6, short: "Sub" },
  { id: 0, short: "Ned" },
] as const;

type PlannerView = "WEEK" | "MONTH";
type RangeScope = "DAY" | "WEEK" | "MONTH" | "YEAR" | "CUSTOM" | "INDEFINITE";
type ChangeScope = "OCCURRENCE" | "FUTURE" | "SERIES";
type BreakMode = "INHERIT" | "CUSTOM" | "NONE";
type BulkDeleteScope = "DAY" | "WEEK" | "MONTH" | "YEAR" | "FUTURE" | "ALL";

type Preset = {
  id: number;
  name: string;
  startsAt: string;
  endsAt: string;
  color: string;
  isActive: boolean;
  sortOrder: number;
};

type Worker = {
  id: number;
  color: string | null;
  user: { name: string | null; image: string | null };
};

type ShiftRule = {
  id: number;
  workerId: number;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  recurrenceKind: "WEEKLY" | "DAILY";
  recurrenceInterval: number;
  recurrenceAnchor: string | null;
  shiftPresetId: number | null;
  isPlannerOverride: boolean;
  breakMode: BreakMode;
  note: string | null;
  createdAt: string;
  breaks: {
    id: number;
    startsAt: string;
    endsAt: string;
    label: string | null;
  }[];
  worker: { user: { name: string | null } };
  shiftPreset: {
    id: number;
    name: string;
    color: string;
    isActive: boolean;
  } | null;
  optimisticStatus?: "saving" | "confirmed";
};

type AssignmentInput = {
  workerIds: number[];
  shiftPresetId: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  recurrenceKind: "WEEKLY" | "DAILY";
  recurrenceInterval: number;
  daysOfWeek: number[];
};

type SelectedOccurrence = { shift: ShiftRule; date: string };

type PresetDraft = Omit<Preset, "id">;

/** Future shifts still carrying a preset's previous times. */
type PresetSyncPrompt = {
  presetId: number;
  draft: PresetDraft;
  previous: { startsAt: string; endsAt: string };
  next: { startsAt: string; endsAt: string };
  shifts: {
    workerId: number;
    workerName: string | null;
    dayOfWeek: number;
    startsAt: string;
    endsAt: string;
  }[];
};

type PresetSaveResponse = {
  preset: Preset;
  syncedCount: number;
  outOfSync: {
    previous: { startsAt: string; endsAt: string };
    shifts: PresetSyncPrompt["shifts"];
  } | null;
};

const EMPTY_PRESET: PresetDraft = {
  name: "",
  startsAt: "09:00",
  endsAt: "17:00",
  color: "#6366F1",
  isActive: true,
  sortOrder: 0,
};

function utcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addDays(value: string, amount: number): string {
  return formatScheduleDate(
    new Date(utcDate(value).getTime() + amount * DAY_MS),
  );
}

function startOfWeek(value: string): string {
  const weekday = weekdayForScheduleDate(value);
  return addDays(value, -((weekday + 6) % 7));
}

function startOfMonth(value: string): string {
  return `${value.slice(0, 8)}01`;
}

function endOfMonth(value: string): string {
  const date = utcDate(startOfMonth(value));
  return formatScheduleDate(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
  );
}

function addMonthsMinusDay(value: string, months: number): string {
  const date = utcDate(value);
  const targetMonthStart = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();
  const clampedDay = Math.min(date.getUTCDate(), lastDay);
  const target = new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth(),
      clampedDay,
    ),
  );
  return formatScheduleDate(
    clampedDay < date.getUTCDate()
      ? target
      : new Date(target.getTime() - DAY_MS),
  );
}

function addYearsMinusDay(value: string, years: number): string {
  const date = utcDate(value);
  const targetMonthStart = new Date(
    Date.UTC(date.getUTCFullYear() + years, date.getUTCMonth(), 1),
  );
  const lastDay = new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();
  const clampedDay = Math.min(date.getUTCDate(), lastDay);
  const target = new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth(),
      clampedDay,
    ),
  );
  return formatScheduleDate(
    clampedDay < date.getUTCDate()
      ? target
      : new Date(target.getTime() - DAY_MS),
  );
}

function dateLabel(value: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("hr-HR", {
    timeZone: "UTC",
    ...options,
  }).format(utcDate(value));
}

function getErrorMessage(body: unknown, fallback: string): string {
  if (
    body &&
    typeof body === "object" &&
    "error" in body &&
    typeof body.error === "string"
  ) {
    return body.error;
  }
  return fallback;
}

function sameScheduleDate(left: string | null, right: string | null): boolean {
  if (left === null || right === null) return left === right;
  return formatScheduleDate(left) === formatScheduleDate(right);
}

function isSameShiftRule(left: ShiftRule, right: ShiftRule): boolean {
  return (
    left.workerId === right.workerId &&
    left.shiftPresetId === right.shiftPresetId &&
    left.dayOfWeek === right.dayOfWeek &&
    left.startsAt === right.startsAt &&
    left.endsAt === right.endsAt &&
    left.recurrenceKind === right.recurrenceKind &&
    left.recurrenceInterval === right.recurrenceInterval &&
    sameScheduleDate(left.effectiveFrom, right.effectiveFrom) &&
    sameScheduleDate(left.effectiveTo, right.effectiveTo) &&
    sameScheduleDate(left.recurrenceAnchor, right.recurrenceAnchor)
  );
}

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = (await response.json()) as unknown;
  if (!response.ok)
    throw new Error(getErrorMessage(body, "Zahtjev nije uspio."));
  return body as T;
}

export function ShiftPlanner({
  locationName,
  today,
  canManage,
  initialWorkerId,
  initialData,
}: {
  locationName: string;
  today: string;
  canManage: boolean;
  initialWorkerId?: number;
  initialData: ShiftPlannerData;
}) {
  const optimisticIdRef = useRef(0);
  const pendingDropKeysRef = useRef(new Set<string>());
  const initialRangeRef = useRef<string | null>(
    `${initialData.from}:${initialData.to}`,
  );
  const [view, setView] = useState<PlannerView>("WEEK");
  const [focusDate, setFocusDate] = useState(today);
  const [workers, setWorkers] = useState<Worker[]>(initialData.workers);
  const [shifts, setShifts] = useState<ShiftRule[]>(initialData.shifts);
  const [pendingShifts, setPendingShifts] = useState<ShiftRule[]>([]);
  const [presets, setPresets] = useState<Preset[]>(initialData.presets);
  const [openingHours, setOpeningHours] = useState<OpeningHour[]>(
    initialData.openingHours,
  );
  const [activePresetId, setActivePresetId] = useState<number | null>(
    initialData.presets.find((preset) => preset.isActive)?.id ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [mutationCount, setMutationCount] = useState(0);
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  const [rangeDialogOpen, setRangeDialogOpen] = useState(false);
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
  const [quickAddDate, setQuickAddDate] = useState<string | null>(null);
  const [editingOccurrence, setEditingOccurrence] =
    useState<SelectedOccurrence | null>(null);
  const [deletingOccurrence, setDeletingOccurrence] =
    useState<SelectedOccurrence | null>(null);
  const mutating = mutationCount > 0;

  const visibleRange = useMemo(() => {
    if (view === "WEEK") {
      const from = startOfWeek(focusDate);
      return { from, to: addDays(from, 6) };
    }
    const monthStart = startOfMonth(focusDate);
    const from = startOfWeek(monthStart);
    const monthEnd = endOfMonth(focusDate);
    const daysToSunday = (7 - weekdayForScheduleDate(monthEnd)) % 7;
    return { from, to: addDays(monthEnd, daysToSunday) };
  }, [focusDate, view]);

  const dates = useMemo(() => {
    const count =
      Math.round(
        (utcDate(visibleRange.to).getTime() -
          utcDate(visibleRange.from).getTime()) /
          DAY_MS,
      ) + 1;
    return Array.from({ length: count }, (_, index) =>
      addDays(visibleRange.from, index),
    );
  }, [visibleRange]);

  const displayedShifts = useMemo(
    () => [
      ...shifts,
      ...pendingShifts.filter(
        (pending) =>
          !shifts.some((persisted) => isSameShiftRule(pending, persisted)),
      ),
    ],
    [pendingShifts, shifts],
  );

  const loadPlanner = useCallback(async () => {
    setLoading(true);
    try {
      const planner = await jsonRequest<{
        workers: Worker[];
        shifts: ShiftRule[];
        presets: Preset[];
        openingHours: OpeningHour[];
      }>(
        `/api/admin/scheduling/shift-assignments?from=${visibleRange.from}&to=${visibleRange.to}`,
      );
      setWorkers(planner.workers);
      setShifts(planner.shifts);
      setOpeningHours(planner.openingHours);
      setPendingShifts((current) =>
        current.filter(
          (pending) =>
            !planner.shifts.some((persisted) =>
              isSameShiftRule(pending, persisted),
            ),
        ),
      );
      setPresets(planner.presets);
      setActivePresetId((current) => {
        if (planner.presets.some((preset) => preset.id === current)) {
          return current;
        }
        return planner.presets.find((preset) => preset.isActive)?.id ?? null;
      });
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Planer nije učitan.",
      );
      return false;
    } finally {
      setLoading(false);
    }
  }, [visibleRange.from, visibleRange.to]);

  useEffect(() => {
    const rangeKey = `${visibleRange.from}:${visibleRange.to}`;
    if (initialRangeRef.current === rangeKey) {
      initialRangeRef.current = null;
      return;
    }
    void loadPlanner();
  }, [loadPlanner, visibleRange.from, visibleRange.to]);

  const assign = useCallback(
    async (
      input: AssignmentInput,
      options?: { optimisticRule?: ShiftRule },
    ) => {
      if (!canManage) return;
      const optimisticRule = options?.optimisticRule;
      if (optimisticRule) {
        setPendingShifts((current) => [...current, optimisticRule]);
      }
      setMutationCount((current) => current + 1);
      try {
        const result = await jsonRequest<{
          createdCount: number;
          reappliedCount: number;
        }>("/api/admin/scheduling/shift-assignments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const reloaded = await loadPlanner();
        if (optimisticRule) {
          setPendingShifts((current) =>
            reloaded
              ? current.filter((shift) => shift.id !== optimisticRule.id)
              : current.map((shift) =>
                  shift.id === optimisticRule.id
                    ? { ...shift, optimisticStatus: "confirmed" }
                    : shift,
                ),
          );
        }
        toast.success(
          result.createdCount
            ? `Dodano pravila smjene: ${result.createdCount}.`
            : result.reappliedCount
              ? "Odabrana smjena je ponovno primijenjena."
              : "Nije bilo promjena u rasporedu.",
        );
      } catch (error) {
        if (optimisticRule) {
          setPendingShifts((current) =>
            current.filter((shift) => shift.id !== optimisticRule.id),
          );
        }
        toast.error(
          error instanceof Error ? error.message : "Dodjela nije uspjela.",
        );
      } finally {
        setMutationCount((current) => Math.max(0, current - 1));
      }
    },
    [canManage, loadPlanner],
  );

  const assignOneDay = useCallback(
    async (workerId: number, date: string, presetId?: number) => {
      const preset = presets.find(
        (candidate) =>
          candidate.id === (presetId ?? activePresetId) && candidate.isActive,
      );
      const worker = workers.find((candidate) => candidate.id === workerId);
      if (!preset) {
        toast.error("Prvo odaberite predložak smjene.");
        return;
      }
      if (!worker) {
        toast.error("Odabrani djelatnik više nije dostupan.");
        return;
      }

      const dropKey = `${workerId}:${preset.id}:${date}`;
      const effectiveWorkerShifts = effectiveShiftRulesForDate(
        displayedShifts.filter((shift) => shift.workerId === workerId),
        date,
      );
      const duplicate = effectiveWorkerShifts.some(
        (shift) =>
          shift.shiftPresetId === preset.id &&
          shift.startsAt === preset.startsAt &&
          shift.endsAt === preset.endsAt &&
          isShiftActiveOnDate(shift, date),
      );
      if (duplicate || pendingDropKeysRef.current.has(dropKey)) {
        toast("Ta je smjena već dodijeljena tom djelatniku za ovaj datum.");
        return;
      }

      const optimisticId = optimisticIdRef.current - 1;
      optimisticIdRef.current = optimisticId;
      const optimisticRule: ShiftRule = {
        id: optimisticId,
        workerId,
        dayOfWeek: weekdayForScheduleDate(date),
        startsAt: preset.startsAt,
        endsAt: preset.endsAt,
        effectiveFrom: date,
        effectiveTo: date,
        recurrenceKind: "WEEKLY",
        recurrenceInterval: 1,
        recurrenceAnchor: date,
        shiftPresetId: preset.id,
        worker: { user: { name: worker.user.name } },
        shiftPreset: {
          id: preset.id,
          name: preset.name,
          color: preset.color,
          isActive: preset.isActive,
        },
        isPlannerOverride: true,
        breakMode: "INHERIT",
        note: null,
        createdAt: new Date().toISOString(),
        breaks: [],
        optimisticStatus: "saving",
      };

      pendingDropKeysRef.current.add(dropKey);
      try {
        await assign(
          {
            workerIds: [workerId],
            shiftPresetId: preset.id,
            effectiveFrom: date,
            effectiveTo: date,
            recurrenceKind: "WEEKLY",
            recurrenceInterval: 1,
            daysOfWeek: [weekdayForScheduleDate(date)],
          },
          { optimisticRule },
        );
      } finally {
        pendingDropKeysRef.current.delete(dropKey);
      }
    },
    [activePresetId, assign, displayedShifts, presets, workers],
  );

  const updateRule = async (
    selection: SelectedOccurrence,
    input: {
      scope: ChangeScope;
      startsAt: string;
      endsAt: string;
      note: string;
      breakMode: BreakMode;
      breaks: { startsAt: string; endsAt: string; label: string }[];
    },
  ) => {
    if (!canManage) return;
    setMutationCount((current) => current + 1);
    try {
      await jsonRequest(
        `/api/admin/scheduling/shift-assignments/${selection.shift.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            occurrenceDate: selection.date,
            ...input,
            breaks: input.breakMode === "CUSTOM" ? input.breaks : [],
          }),
        },
      );
      await loadPlanner();
      setEditingOccurrence(null);
      toast.success("Smjena je ažurirana.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Promjena nije uspjela.",
      );
    } finally {
      setMutationCount((current) => Math.max(0, current - 1));
    }
  };

  const removeRule = async (
    selection: SelectedOccurrence,
    scope: ChangeScope,
  ) => {
    if (!canManage) return;
    setMutationCount((current) => current + 1);
    try {
      const query = new URLSearchParams({
        date: selection.date,
        scope,
      });
      await jsonRequest(
        `/api/admin/scheduling/shift-assignments/${selection.shift.id}?${query.toString()}`,
        { method: "DELETE" },
      );
      await loadPlanner();
      setDeletingOccurrence(null);
      toast.success("Dodjela smjene je uklonjena.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Brisanje nije uspjelo.",
      );
    } finally {
      setMutationCount((current) => Math.max(0, current - 1));
    }
  };

  const moveFocus = (direction: -1 | 1) => {
    if (view === "WEEK") setFocusDate(addDays(focusDate, direction * 7));
    else {
      const date = utcDate(focusDate);
      setFocusDate(
        formatScheduleDate(
          new Date(
            Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1),
          ),
        ),
      );
    }
  };

  return (
    <DragDropProvider
      onDragEnd={({ canceled, operation }) => {
        if (canceled) return;
        const workerId = Number(operation.source?.data.workerId);
        const date: unknown = operation.target?.data.date;
        if (Number.isInteger(workerId) && typeof date === "string") {
          void assignOneDay(workerId, date);
        }
      }}
    >
      <div className="min-w-0 space-y-4 pb-12">
        <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              {locationName}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              Smjene
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Odaberite smjenu i povucite djelatnika na željeni dan — ili ga
              dodajte tipkom + u danu.
            </p>
          </div>
          {/*
            On phones the navigation and the view switch each take their own
            row so nothing has to shrink below a comfortable tap target.
          */}
          <div className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-muted p-1.5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex min-w-0 items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="Prethodno razdoblje"
                onClick={() => moveFocus(-1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                className="shrink-0"
                onClick={() => setFocusDate(today)}
              >
                Danas
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="Sljedeće razdoblje"
                onClick={() => moveFocus(1)}
              >
                <ChevronRight />
              </Button>
              <span className="min-w-0 flex-1 truncate px-2 text-center text-sm font-semibold capitalize sm:min-w-40 sm:flex-none">
                {dateLabel(focusDate, { month: "long", year: "numeric" })}
              </span>
            </div>
            <div className="flex rounded-lg bg-background p-0.5 sm:ml-1">
              <Button
                size="sm"
                className="flex-1 sm:flex-none"
                variant={view === "WEEK" ? "default" : "ghost"}
                onClick={() => setView("WEEK")}
              >
                Tjedan
              </Button>
              <Button
                size="sm"
                className="flex-1 sm:flex-none"
                variant={view === "MONTH" ? "default" : "ghost"}
                onClick={() => setView("MONTH")}
              >
                Mjesec
              </Button>
            </div>
          </div>
        </div>

        <section className="rounded-2xl bg-card p-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
              <span className="shrink-0 px-1 text-xs font-medium text-muted-foreground">
                Smjena
              </span>
              {presets
                .filter((preset) => preset.isActive)
                .map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setActivePresetId(preset.id)}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition",
                      activePresetId === preset.id
                        ? "bg-foreground text-background shadow-xs"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: preset.color }}
                    />
                    {preset.name}
                    <span className="text-xs opacity-70">
                      {preset.startsAt}–{preset.endsAt}
                    </span>
                  </button>
                ))}
              {!loading && !presets.some((preset) => preset.isActive) && (
                <span className="px-2 text-sm text-muted-foreground">
                  Prvo dodajte predložak smjene.
                </span>
              )}
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-1.5 lg:shrink-0 lg:flex-nowrap">
                <Button
                  size="sm"
                  variant="ghost"
                  className="flex-1 lg:flex-none"
                  onClick={() => setPresetDialogOpen(true)}
                >
                  <Settings2 className="size-4" /> Predlošci
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 lg:flex-none"
                  onClick={() => setRangeDialogOpen(true)}
                >
                  <CalendarRange className="size-4" /> Razdoblje
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="flex-1 text-destructive hover:text-destructive lg:flex-none"
                  onClick={() => setBulkDeleteDialogOpen(true)}
                >
                  <Trash2 className="size-4" /> Očisti
                </Button>
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl bg-card">
          <div className="flex flex-col gap-3 bg-muted/30 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UsersRound className="size-4" />
              </div>
              <div className="flex min-w-0 flex-wrap gap-2">
                {workers.map((worker) => (
                  <WorkerChip
                    key={worker.id}
                    worker={worker}
                    canManage={canManage}
                    highlighted={worker.id === initialWorkerId}
                  />
                ))}
                {!loading && workers.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Nema aktivnih djelatnika na ovoj lokaciji.
                  </p>
                )}
              </div>
            </div>
            {mutating && (
              <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                <LoaderCircle className="size-3.5 animate-spin" /> Spremanje…
              </span>
            )}
          </div>
          <div className="p-2 sm:p-3">
            <PlannerGrid
              dates={dates}
              focusDate={focusDate}
              view={view}
              today={today}
              loading={loading}
              shifts={displayedShifts}
              openingHours={openingHours}
              canManage={canManage}
              onAdd={setQuickAddDate}
              onEdit={(shift, date) => setEditingOccurrence({ shift, date })}
              onRemove={(shift, date) => setDeletingOccurrence({ shift, date })}
            />
          </div>
        </section>

        {canManage && (
          <>
            <Dialog open={presetDialogOpen} onOpenChange={setPresetDialogOpen}>
              <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto overflow-x-hidden">
                <DialogHeader>
                  <DialogTitle>Predlošci smjena</DialogTitle>
                  <DialogDescription>
                    Naziv, boja i standardno vrijeme koje koristite pri dodjeli.
                  </DialogDescription>
                </DialogHeader>
                <PresetPanel
                  presets={presets}
                  activePresetId={activePresetId}
                  onSelect={setActivePresetId}
                  canManage={canManage}
                  onChanged={loadPlanner}
                  compact
                />
              </DialogContent>
            </Dialog>
            <Dialog open={rangeDialogOpen} onOpenChange={setRangeDialogOpen}>
              <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto overflow-x-hidden sm:w-full sm:max-w-3xl">
                <DialogHeader>
                  <DialogTitle>Dodjela za razdoblje</DialogTitle>
                  <DialogDescription>
                    Postavite ponavljajući raspored za jednog ili više
                    djelatnika.
                  </DialogDescription>
                </DialogHeader>
                <RangeAssignmentForm
                  workers={workers}
                  presets={presets.filter((preset) => preset.isActive)}
                  initialDate={focusDate}
                  activePresetId={activePresetId}
                  mutating={mutating}
                  onAssign={assign}
                  compact
                />
              </DialogContent>
            </Dialog>
            <BulkShiftDeleteDialog
              open={bulkDeleteDialogOpen}
              onOpenChange={setBulkDeleteDialogOpen}
              workers={workers}
              presets={presets}
              initialDate={focusDate}
              onCompleted={loadPlanner}
            />
            <QuickAddDialog
              date={quickAddDate}
              workers={workers}
              presets={presets.filter((preset) => preset.isActive)}
              activePresetId={activePresetId}
              shifts={displayedShifts}
              onOpenChange={(open) => !open && setQuickAddDate(null)}
              onAdd={(workerId, date, presetId) => {
                setQuickAddDate(null);
                void assignOneDay(workerId, date, presetId);
              }}
            />
            <ShiftEditDialog
              selection={editingOccurrence}
              saving={mutating}
              onOpenChange={(open) => !open && setEditingOccurrence(null)}
              onSave={updateRule}
            />
            <ShiftDeleteDialog
              selection={deletingOccurrence}
              deleting={mutating}
              onOpenChange={(open) => !open && setDeletingOccurrence(null)}
              onDelete={removeRule}
            />
          </>
        )}
      </div>
    </DragDropProvider>
  );
}

function WorkerChip({
  worker,
  canManage,
  highlighted,
}: {
  worker: Worker;
  canManage: boolean;
  highlighted: boolean;
}) {
  const { ref, isDragging } = useDraggable({
    id: `worker-${worker.id}`,
    type: "worker",
    data: { workerId: worker.id },
    disabled: !canManage,
  });

  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "group shrink-0 touch-none select-none rounded-full",
        canManage && "cursor-grab active:cursor-grabbing",
        isDragging && "cursor-grabbing",
      )}
    >
      <span
        className={cn(
          "flex items-center gap-1.5 rounded-full bg-background px-3 py-1.5 text-sm font-medium shadow-xs transition-[transform,box-shadow,opacity] duration-150 ease-out group-hover:shadow-sm",
          isDragging && "scale-105 opacity-90 shadow-lg ring-1 ring-primary/25",
          highlighted && "bg-primary/10 text-primary ring-1 ring-primary/25",
        )}
      >
        {canManage && <GripVertical className="size-4 text-muted-foreground" />}
        <span
          className="size-2.5 rounded-full"
          style={{ background: worker.color ?? "#94A3B8" }}
        />
        {worker.user.name ?? `Djelatnik ${worker.id}`}
      </span>
    </button>
  );
}

function PlannerDateCell({
  date,
  layout,
  canManage,
  className,
  children,
}: {
  date: string;
  /**
   * The agenda list and the seven-column grid render the same dates, and only
   * one of them is visible at a time. dnd-kit keys droppables by id, so sharing
   * one id per date meant the later registration — the grid, `display:none` on
   * a phone — replaced the visible agenda cell. Its zero-sized box never
   * collided with the pointer, which is why a drag started on touch but never
   * found a drop target.
   */
  layout: "agenda" | "grid";
  canManage: boolean;
  className: string;
  children: ReactNode;
}) {
  const { ref, isDropTarget } = useDroppable({
    id: `date-${layout}-${date}`,
    accept: "worker",
    data: { date },
    disabled: !canManage,
  });

  return (
    <div
      ref={ref}
      className={cn(
        className,
        isDropTarget &&
          "relative z-1 bg-primary/10 ring-2 ring-inset ring-primary/50",
      )}
    >
      {children}
    </div>
  );
}

function shiftsForDate(shifts: ShiftRule[], date: string) {
  const shiftsByWorker = new Map<number, ShiftRule[]>();
  shifts
    .filter((shift) => isShiftActiveOnDate(shift, date))
    .forEach((shift) => {
      const current = shiftsByWorker.get(shift.workerId) ?? [];
      current.push(shift);
      shiftsByWorker.set(shift.workerId, current);
    });
  return Array.from(shiftsByWorker.values())
    .flatMap((workerShifts) => effectiveShiftRulesForDate(workerShifts, date))
    .sort(
      (left, right) =>
        left.startsAt.localeCompare(right.startsAt) ||
        (left.worker.user.name ?? "").localeCompare(
          right.worker.user.name ?? "",
        ),
    );
}

function ShiftChip({
  shift,
  date,
  openingHour,
  canManage,
  onEdit,
  onRemove,
}: {
  shift: ShiftRule;
  date: string;
  openingHour: OpeningHour | null;
  canManage: boolean;
  onEdit: (rule: ShiftRule, date: string) => void;
  onRemove: (rule: ShiftRule, date: string) => void;
}) {
  // The location's opening hours win: showing the raw template here would
  // promise hours that booking availability already refuses to sell.
  const effective = effectiveShiftRange(shift, openingHour);
  const clipped = isShiftClipped(shift, effective);
  const recurrenceLabel =
    shift.recurrenceKind === "DAILY"
      ? `Svaka ${shift.recurrenceInterval} dana`
      : `Svaka ${shift.recurrenceInterval} tjedna`;

  return (
    <div
      className={cn(
        "group rounded-lg bg-muted/65 p-2 text-xs transition hover:bg-muted",
        shift.optimisticStatus && "ring-1 ring-primary/30 ring-offset-1",
      )}
      style={{
        boxShadow: `inset 3px 0 0 ${shift.shiftPreset?.color ?? "#94A3B8"}`,
      }}
      title={
        clipped
          ? `${recurrenceLabel} · predložak ${shift.startsAt}–${shift.endsAt}, radno vrijeme lokacije ${
              openingHour && !openingHour.isClosed
                ? `${openingHour.opensAt}–${openingHour.closesAt}`
                : "zatvoreno"
            }`
          : recurrenceLabel
      }
    >
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0">
          <p className="truncate font-semibold">
            {shift.worker.user.name ?? `Djelatnik ${shift.workerId}`}
          </p>
          <p className="truncate text-muted-foreground">
            {shift.shiftPreset?.name ?? "Prilagođena"} ·{" "}
            {effective ? (
              <span className={cn(clipped && "font-medium text-foreground")}>
                {effective.startsAt}–{effective.endsAt}
              </span>
            ) : (
              <span className="font-medium text-destructive">
                izvan radnog vremena
              </span>
            )}
          </p>
          {clipped && effective && (
            <p className="truncate text-[10px] text-muted-foreground/80">
              predložak {shift.startsAt}–{shift.endsAt} · skraćeno radnim
              vremenom lokacije
            </p>
          )}
        </div>
        {canManage && !shift.optimisticStatus && (
          <div className="flex shrink-0 items-center opacity-100 transition md:opacity-60 md:group-hover:opacity-100">
            <button
              type="button"
              className="rounded p-1.5 text-muted-foreground hover:bg-background hover:text-foreground md:p-1"
              aria-label="Uredi smjenu"
              onClick={() => onEdit(shift, date)}
            >
              <Pencil className="size-3.5" />
            </button>
            <button
              type="button"
              className="rounded p-1.5 text-muted-foreground hover:bg-background hover:text-destructive md:p-1"
              aria-label="Ukloni smjenu"
              onClick={() => onRemove(shift, date)}
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        )}
      </div>
      {shift.optimisticStatus && (
        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-primary">
          {shift.optimisticStatus === "saving" ? (
            <LoaderCircle className="size-3 animate-spin" />
          ) : (
            <Save className="size-3" />
          )}
          {shift.optimisticStatus === "saving" ? "Spremanje…" : "Spremljeno"}
        </span>
      )}
      {!shift.optimisticStatus && shift.breakMode !== "INHERIT" && (
        <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
          <Coffee className="size-3" />
          {shift.breakMode === "NONE"
            ? "bez pauze"
            : `${shift.breaks.length} pauza`}
        </span>
      )}
      {(shift.recurrenceInterval > 1 ||
        shift.recurrenceKind === "DAILY" ||
        shift.effectiveFrom !== shift.effectiveTo) && (
        <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
          <Repeat2 className="size-3" /> obrazac
        </span>
      )}
    </div>
  );
}

/**
 * Fallback to drag and drop: every day cell carries a full-width "+" strip so a
 * worker can be picked from a dialog instead of being dragged onto the day.
 */
function AddShiftButton({
  date,
  empty,
  onClick,
}: {
  date: string;
  empty: boolean;
  onClick: (date: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(date)}
      aria-label={`Dodaj djelatnika – ${dateLabel(date, {
        day: "numeric",
        month: "long",
      })}`}
      className={cn(
        "flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-muted-foreground/30 font-medium text-muted-foreground transition-colors",
        "hover:border-primary/50 hover:bg-primary/6 hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40",
        empty ? "px-2 py-3.5 text-[11px]" : "py-1.5 text-[10px]",
      )}
    >
      <Plus className={empty ? "size-4" : "size-3.5"} />
      {empty ? "Dodaj djelatnika" : "Dodaj"}
    </button>
  );
}

function PlannerGrid({
  dates,
  focusDate,
  view,
  today,
  loading,
  shifts,
  openingHours,
  canManage,
  onAdd,
  onEdit,
  onRemove,
}: {
  dates: string[];
  focusDate: string;
  view: PlannerView;
  today: string;
  loading: boolean;
  shifts: ShiftRule[];
  openingHours: OpeningHour[];
  canManage: boolean;
  onAdd: (date: string) => void;
  onEdit: (rule: ShiftRule, date: string) => void;
  onRemove: (rule: ShiftRule, date: string) => void;
}) {
  const isOutsideMonth = (date: string) =>
    view === "MONTH" && date.slice(0, 7) !== focusDate.slice(0, 7);
  const openingHourFor = (date: string) =>
    openingHourForDay(openingHours, weekdayForScheduleDate(date));

  return (
    <>
      {/*
        Phones get an agenda list instead of the seven-column grid: a 7×~120px
        calendar cannot be read or dropped onto on a 360px screen, and the grid
        below would have to be dragged sideways. Each layout registers its own
        droppable per date (see PlannerDateCell) so the visible one is always
        the one that receives the drop.
      */}
      <div className="space-y-1.5 md:hidden">
        {dates
          .filter((date) => !isOutsideMonth(date))
          .map((date) => {
            const dayShifts = shiftsForDate(shifts, date);
            const weekday = WEEKDAYS.find(
              (day) => day.id === weekdayForScheduleDate(date),
            );
            return (
              <PlannerDateCell
                key={date}
                date={date}
                layout="agenda"
                canManage={canManage}
                className={cn(
                  "flex gap-3 rounded-xl border bg-background p-3 transition-[background-color,box-shadow] duration-150",
                  date === today && "border-primary/40 bg-primary/4.5",
                )}
              >
                <div className="w-11 shrink-0 text-center">
                  <p className="text-[11px] font-medium uppercase text-muted-foreground">
                    {weekday?.short}
                  </p>
                  <span
                    className={cn(
                      "mx-auto mt-0.5 flex size-8 items-center justify-center rounded-full text-sm font-semibold",
                      date === today && "bg-primary text-primary-foreground",
                    )}
                  >
                    {Number(date.slice(-2))}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {dayShifts.map((shift) => (
                    <ShiftChip
                      key={shift.id}
                      shift={shift}
                      date={date}
                      openingHour={openingHourFor(date)}
                      canManage={canManage}
                      onEdit={onEdit}
                      onRemove={onRemove}
                    />
                  ))}
                  {canManage ? (
                    <AddShiftButton
                      date={date}
                      empty={dayShifts.length === 0}
                      onClick={onAdd}
                    />
                  ) : (
                    !loading &&
                    dayShifts.length === 0 && (
                      <div className="rounded-lg border border-dashed px-2 py-3 text-center text-[11px] text-muted-foreground">
                        Nema smjena
                      </div>
                    )
                  )}
                </div>
              </PlannerDateCell>
            );
          })}
      </div>

      <div className="hidden overflow-x-auto rounded-xl bg-muted/40 p-px md:block">
        <div className="grid min-w-[820px] grid-cols-7 bg-primary dark:bg-secondary">
          {WEEKDAYS.map((day) => (
            <div
              key={day.id}
              className="px-3 py-2 text-center text-xs font-semibold text-secondary dark:text-secondary-foreground"
            >
              {day.short}
            </div>
          ))}
        </div>
        <div className="grid min-w-[820px] grid-cols-7 gap-px bg-muted/60 py-2">
          {dates.map((date) => {
            const dayShifts = shiftsForDate(shifts, date);
            const outsideMonth = isOutsideMonth(date);
            return (
              <PlannerDateCell
                key={date}
                date={date}
                layout="grid"
                canManage={canManage}
                className={cn(
                  "min-h-44 bg-background p-2 transition-[background-color,box-shadow] duration-150 hover:bg-primary/2.5",
                  outsideMonth && "bg-muted/30 text-muted-foreground",
                  date === today && "rounded-xl bg-primary/[0.145]",
                  view === "WEEK" && "min-h-80",
                )}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full text-sm font-semibold",
                      date === today && "bg-primary text-primary-foreground",
                    )}
                  >
                    {Number(date.slice(-2))}
                  </span>
                  {view === "WEEK" && (
                    <span className="text-[11px] text-muted-foreground">
                      {dateLabel(date, { month: "short" })}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {dayShifts.map((shift) => (
                    <ShiftChip
                      key={shift.id}
                      shift={shift}
                      date={date}
                      openingHour={openingHourFor(date)}
                      canManage={canManage}
                      onEdit={onEdit}
                      onRemove={onRemove}
                    />
                  ))}
                  {canManage ? (
                    <AddShiftButton
                      date={date}
                      empty={dayShifts.length === 0}
                      onClick={onAdd}
                    />
                  ) : (
                    !loading &&
                    dayShifts.length === 0 && (
                      <div className="rounded-lg border border-dashed px-2 py-4 text-center text-[11px] text-muted-foreground">
                        Nema smjena
                      </div>
                    )
                  )}
                </div>
              </PlannerDateCell>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Pick a preset and a worker for one day — the click-only path into the grid. */
function QuickAddDialog({
  date,
  workers,
  presets,
  activePresetId,
  shifts,
  onOpenChange,
  onAdd,
}: {
  date: string | null;
  workers: Worker[];
  presets: Preset[];
  activePresetId: number | null;
  shifts: ShiftRule[];
  onOpenChange: (open: boolean) => void;
  onAdd: (workerId: number, date: string, presetId: number) => void;
}) {
  const [pickedPresetId, setPickedPresetId] = useState<number | null>(null);
  const [openedFor, setOpenedFor] = useState(date);

  // Each opening starts from the preset selected in the planner toolbar.
  if (date !== openedFor) {
    setOpenedFor(date);
    setPickedPresetId(null);
  }

  const presetId =
    presets.find((preset) => preset.id === pickedPresetId)?.id ??
    presets.find((preset) => preset.id === activePresetId)?.id ??
    presets[0]?.id ??
    null;
  const dayShifts = date ? shiftsForDate(shifts, date) : [];

  return (
    <Dialog open={date !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>Dodaj djelatnika u smjenu</DialogTitle>
          <DialogDescription className="first-letter:uppercase">
            {date
              ? dateLabel(date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })
              : ""}
          </DialogDescription>
        </DialogHeader>

        {presets.length === 0 || workers.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            {presets.length === 0
              ? "Prvo dodajte predložak smjene."
              : "Nema aktivnih djelatnika na ovoj lokaciji."}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                1. Odaberite smjenu
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPickedPresetId(preset.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition",
                      preset.id === presetId
                        ? "bg-foreground text-background shadow-xs"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: preset.color }}
                    />
                    {preset.name}
                    <span className="text-xs opacity-70">
                      {preset.startsAt}–{preset.endsAt}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                2. Odaberite djelatnika
              </Label>
              <div className="max-h-[45vh] space-y-1.5 overflow-y-auto">
                {workers.map((worker) => {
                  const workerShifts = dayShifts.filter(
                    (shift) => shift.workerId === worker.id,
                  );
                  const assigned = workerShifts.some(
                    (shift) => shift.shiftPresetId === presetId,
                  );
                  return (
                    <button
                      key={worker.id}
                      type="button"
                      disabled={assigned || presetId === null}
                      onClick={() =>
                        date &&
                        presetId !== null &&
                        onAdd(worker.id, date, presetId)
                      }
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                        assigned
                          ? "cursor-default bg-muted/40 text-muted-foreground"
                          : "hover:border-primary/50 hover:bg-primary/6",
                      )}
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: worker.color ?? "#94A3B8" }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {worker.user.name ?? `Djelatnik ${worker.id}`}
                        </span>
                        {workerShifts.length > 0 && (
                          <span className="block truncate text-xs text-muted-foreground">
                            već radi:{" "}
                            {workerShifts
                              .map(
                                (shift) =>
                                  shift.shiftPreset?.name ?? "prilagođena",
                              )
                              .join(", ")}
                          </span>
                        )}
                      </span>
                      {assigned ? (
                        <Check className="size-4 shrink-0 text-primary" />
                      ) : (
                        <Plus className="size-4 shrink-0 text-muted-foreground" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function isRecurringShift(shift: ShiftRule): boolean {
  return (
    !shift.effectiveFrom ||
    !shift.effectiveTo ||
    formatScheduleDate(shift.effectiveFrom) !==
      formatScheduleDate(shift.effectiveTo) ||
    shift.recurrenceKind === "DAILY" ||
    shift.recurrenceInterval > 1
  );
}

function suggestedBreak(startsAt: string, endsAt: string) {
  const toMinutes = (value: string) => {
    const [hours = 0, minutes = 0] = value.split(":").map(Number);
    return hours * 60 + minutes;
  };
  const toClock = (value: number) =>
    `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  const start = toMinutes(startsAt);
  const end = toMinutes(endsAt);
  const breakStart = Math.max(start, Math.floor((start + end - 30) / 10) * 10);
  return {
    startsAt: toClock(breakStart),
    endsAt: toClock(Math.min(end, breakStart + 30)),
    label: "Pauza",
  };
}

function ShiftEditDialog({
  selection,
  saving,
  onOpenChange,
  onSave,
}: {
  selection: SelectedOccurrence | null;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    selection: SelectedOccurrence,
    input: {
      scope: ChangeScope;
      startsAt: string;
      endsAt: string;
      note: string;
      breakMode: BreakMode;
      breaks: { startsAt: string; endsAt: string; label: string }[];
    },
  ) => Promise<void>;
}) {
  const [startsAt, setStartsAt] = useState("09:00");
  const [endsAt, setEndsAt] = useState("17:00");
  const [note, setNote] = useState("");
  const [breakMode, setBreakMode] = useState<BreakMode>("INHERIT");
  const [breaks, setBreaks] = useState<
    { startsAt: string; endsAt: string; label: string }[]
  >([]);
  const [scope, setScope] = useState<ChangeScope>("OCCURRENCE");

  useEffect(() => {
    if (!selection) return;
    setStartsAt(selection.shift.startsAt);
    setEndsAt(selection.shift.endsAt);
    setNote(selection.shift.note ?? "");
    setBreakMode(selection.shift.breakMode);
    setBreaks(
      selection.shift.breaks.map((entry) => ({
        startsAt: entry.startsAt,
        endsAt: entry.endsAt,
        label: entry.label ?? "Pauza",
      })),
    );
    setScope(isRecurringShift(selection.shift) ? "OCCURRENCE" : "SERIES");
  }, [selection]);

  const invalid =
    startsAt >= endsAt ||
    (breakMode === "CUSTOM" &&
      (breaks.length === 0 ||
        breaks.some(
          (entry) =>
            entry.startsAt >= entry.endsAt ||
            entry.startsAt < startsAt ||
            entry.endsAt > endsAt,
        )));

  return (
    <Dialog open={Boolean(selection)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto overflow-x-hidden sm:w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Uredi smjenu</DialogTitle>
          <DialogDescription>
            {selection
              ? `${selection.shift.worker.user.name ?? `Djelatnik ${selection.shift.workerId}`} · ${dateLabel(selection.date, { weekday: "long", day: "numeric", month: "long" })}`
              : "Prilagodite vrijeme smjene."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="shift-edit-start" className="mb-1.5 block">
                Početak
              </Label>
              <Input
                id="shift-edit-start"
                type="time"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="shift-edit-end" className="mb-1.5 block">
                Kraj
              </Label>
              <Input
                id="shift-edit-end"
                type="time"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
              />
            </div>
          </div>

          <div>
            <Label className="mb-1.5 block">Pauza</Label>
            <Select
              value={breakMode}
              onValueChange={(value: BreakMode) => {
                setBreakMode(value);
                if (value === "CUSTOM" && breaks.length === 0) {
                  setBreaks([suggestedBreak(startsAt, endsAt)]);
                }
              }} items={[{ value: "INHERIT", label: <>Uobičajena pauza</> }, { value: "CUSTOM", label: <>Prilagođena pauza</> }, { value: "NONE", label: <>Bez pauze</> }]}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="INHERIT">Uobičajena pauza</SelectItem>
                <SelectItem value="CUSTOM">Prilagođena pauza</SelectItem>
                <SelectItem value="NONE">Bez pauze</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {breakMode === "CUSTOM" && (
            <div className="space-y-2 rounded-xl bg-muted/50 p-3">
              {breaks.map((entry, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
                >
                  <div>
                    <Label className="mb-1 block text-xs text-muted-foreground">
                      Od
                    </Label>
                    <Input
                      type="time"
                      value={entry.startsAt}
                      onChange={(event) =>
                        setBreaks((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, startsAt: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs text-muted-foreground">
                      Do
                    </Label>
                    <Input
                      type="time"
                      value={entry.endsAt}
                      onChange={(event) =>
                        setBreaks((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, endsAt: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Ukloni pauzu"
                    onClick={() =>
                      setBreaks((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              {breaks.length < 4 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setBreaks((current) => [
                      ...current,
                      suggestedBreak(startsAt, endsAt),
                    ])
                  }
                >
                  <Plus /> Dodaj pauzu
                </Button>
              )}
            </div>
          )}

          <div>
            <Label htmlFor="shift-edit-note" className="mb-1.5 block">
              Napomena{" "}
              <span className="font-normal text-muted-foreground">
                (neobavezno)
              </span>
            </Label>
            <Input
              id="shift-edit-note"
              value={note}
              maxLength={160}
              placeholder="Npr. kasniji dolazak"
              onChange={(event) => setNote(event.target.value)}
            />
          </div>

          {selection && isRecurringShift(selection.shift) && (
            <div>
              <Label className="mb-1.5 block">Primijeni promjenu</Label>
              <Select
                value={scope}
                onValueChange={(value: ChangeScope) => setScope(value)} items={[{ value: "OCCURRENCE", label: <>Samo ovaj dan</> }, { value: "FUTURE", label: <>Ovaj i budući termini</> }, { value: "SERIES", label: <>Cijeli obrazac</> }]}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OCCURRENCE">Samo ovaj dan</SelectItem>
                  <SelectItem value="FUTURE">Ovaj i budući termini</SelectItem>
                  <SelectItem value="SERIES">Cijeli obrazac</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Odustani
          </Button>
          <Button
            type="button"
            disabled={!selection || saving || invalid}
            onClick={() =>
              selection &&
              void onSave(selection, {
                scope,
                startsAt,
                endsAt,
                note,
                breakMode,
                breaks,
              })
            }
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            Spremi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShiftDeleteDialog({
  selection,
  deleting,
  onOpenChange,
  onDelete,
}: {
  selection: SelectedOccurrence | null;
  deleting: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (
    selection: SelectedOccurrence,
    scope: ChangeScope,
  ) => Promise<void>;
}) {
  const [scope, setScope] = useState<ChangeScope>("OCCURRENCE");
  useEffect(() => {
    setScope(
      selection && isRecurringShift(selection.shift) ? "OCCURRENCE" : "SERIES",
    );
  }, [selection]);

  return (
    <Dialog open={Boolean(selection)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto overflow-x-hidden sm:w-full sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Trash2 className="size-4" />
          </div>
          <DialogTitle>Ukloniti smjenu?</DialogTitle>
          <DialogDescription>
            {selection
              ? `${selection.shift.worker.user.name ?? `Djelatnik ${selection.shift.workerId}`} · ${selection.shift.startsAt}–${selection.shift.endsAt} · ${dateLabel(selection.date, { day: "numeric", month: "long" })}`
              : "Odaberite način uklanjanja."}
          </DialogDescription>
        </DialogHeader>
        {selection && isRecurringShift(selection.shift) && (
          <div className="py-2">
            <Label className="mb-1.5 block">Što želite ukloniti?</Label>
            <Select
              value={scope}
              onValueChange={(value: ChangeScope) => setScope(value)} items={[{ value: "OCCURRENCE", label: <>Samo ovaj dan</> }, { value: "FUTURE", label: <>Ovaj i budući termini</> }, { value: "SERIES", label: <>Cijeli obrazac</> }]}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OCCURRENCE">Samo ovaj dan</SelectItem>
                <SelectItem value="FUTURE">Ovaj i budući termini</SelectItem>
                <SelectItem value="SERIES">Cijeli obrazac</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Odustani
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!selection || deleting}
            onClick={() => selection && void onDelete(selection, scope)}
          >
            {deleting ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
            Ukloni
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type BulkDeletePreview = {
  preview: boolean;
  matchingRules: number;
  affectedWorkers: number;
  range: { from: string | null; to: string | null };
};

const BULK_DELETE_SCOPES: {
  value: BulkDeleteScope;
  label: string;
  description: string;
}[] = [
  {
    value: "DAY",
    label: "Jedan dan",
    description: "Ukloni samo smjene na odabrani datum.",
  },
  {
    value: "WEEK",
    label: "Tjedan",
    description: "Od ponedjeljka do nedjelje odabranog tjedna.",
  },
  {
    value: "MONTH",
    label: "Mjesec",
    description: "Sve smjene u odabranom kalendarskom mjesecu.",
  },
  {
    value: "YEAR",
    label: "Godina",
    description: "Sve smjene u odabranoj kalendarskoj godini.",
  },
  {
    value: "FUTURE",
    label: "Od datuma nadalje",
    description: "Ukloni od odabranog datuma bez krajnjeg roka.",
  },
  {
    value: "ALL",
    label: "Sve smjene",
    description: "Potpuni novi početak, bez obzira na datum.",
  },
];

function BulkShiftDeleteDialog({
  open,
  onOpenChange,
  workers,
  presets,
  initialDate,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workers: Worker[];
  presets: Preset[];
  initialDate: string;
  onCompleted: () => Promise<unknown>;
}) {
  const previewVersionRef = useRef(0);
  const [scope, setScope] = useState<BulkDeleteScope>("FUTURE");
  const [referenceDate, setReferenceDate] = useState(initialDate);
  const [workerMode, setWorkerMode] = useState<"ALL" | "SELECTED">("ALL");
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<number[]>([]);
  const [keepPresetIds, setKeepPresetIds] = useState<number[]>([]);
  const [preview, setPreview] = useState<BulkDeletePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    previewVersionRef.current += 1;
    setPreview(null);
    if (!open) return;
    setScope("FUTURE");
    setReferenceDate(initialDate);
    setWorkerMode("ALL");
    setSelectedWorkerIds([]);
    setKeepPresetIds([]);
  }, [initialDate, open]);

  const invalidatePreview = () => {
    previewVersionRef.current += 1;
    setPreview(null);
  };
  const payload = (dryRun: boolean) => ({
    scope,
    referenceDate: referenceDate || initialDate,
    workerIds: workerMode === "SELECTED" ? selectedWorkerIds : [],
    keepPresetIds,
    dryRun,
  });
  const selectionMissing =
    workerMode === "SELECTED" && selectedWorkerIds.length === 0;
  const dateMissing = scope !== "ALL" && !referenceDate;
  const invalidSelection = selectionMissing || dateMissing;

  const runPreview = async () => {
    if (invalidSelection) return;
    const previewVersion = previewVersionRef.current;
    setPreviewing(true);
    try {
      const response = await jsonRequest<BulkDeletePreview>(
        "/api/admin/scheduling/shift-assignments/bulk-delete",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload(true)),
        },
      );
      if (previewVersion === previewVersionRef.current) setPreview(response);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Provjera brisanja nije uspjela.",
      );
    } finally {
      setPreviewing(false);
    }
  };

  const remove = async () => {
    if (!preview?.matchingRules || invalidSelection) return;
    setDeleting(true);
    try {
      const result = await jsonRequest<BulkDeletePreview>(
        "/api/admin/scheduling/shift-assignments/bulk-delete",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload(false)),
        },
      );
      await onCompleted();
      onOpenChange(false);
      toast.success(
        `Očišćeno je ${result.matchingRules} ${result.matchingRules === 1 ? "pravilo smjene" : "pravila smjena"}.`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Skupno brisanje nije uspjelo.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const toggleWorker = (workerId: number) => {
    invalidatePreview();
    setSelectedWorkerIds((current) =>
      current.includes(workerId)
        ? current.filter((id) => id !== workerId)
        : [...current, workerId],
    );
  };
  const toggleKeptPreset = (presetId: number) => {
    invalidatePreview();
    setKeepPresetIds((current) =>
      current.includes(presetId)
        ? current.filter((id) => id !== presetId)
        : [...current, presetId],
    );
  };

  const rangeDescription = preview
    ? !preview.range.from
      ? "Svi datumi"
      : preview.range.to
        ? `${dateLabel(preview.range.from, { day: "numeric", month: "short", year: "numeric" })} – ${dateLabel(preview.range.to, { day: "numeric", month: "short", year: "numeric" })}`
        : `Od ${dateLabel(preview.range.from, { day: "numeric", month: "short", year: "numeric" })} nadalje`
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Trash2 className="size-4" />
          </div>
          <DialogTitle>Skupno čišćenje smjena</DialogTitle>
          <DialogDescription>
            Odaberite što želite ukloniti. Prije brisanja vidjet ćete točan
            sažetak zahvaćenih pravila.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          <div>
            <Label className="mb-1.5 block">Razdoblje</Label>
            <Select
              value={scope}
              onValueChange={(value: BulkDeleteScope) => {
                setScope(value);
                invalidatePreview();
              }} items={[...BULK_DELETE_SCOPES.map((option) => ({ value: option.value, label: <>{option.label}</> }))]}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BULK_DELETE_SCOPES.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {
                BULK_DELETE_SCOPES.find((option) => option.value === scope)
                  ?.description
              }
            </p>
          </div>

          {scope !== "ALL" && (
            <div>
              <Label htmlFor="bulk-delete-date" className="mb-1.5 block">
                Referentni datum
              </Label>
              <Input
                id="bulk-delete-date"
                type="date"
                value={referenceDate}
                onChange={(event) => {
                  setReferenceDate(event.target.value);
                  invalidatePreview();
                }}
              />
              {dateMissing && (
                <p className="mt-1.5 text-xs text-destructive">
                  Odaberite datum.
                </p>
              )}
            </div>
          )}

          <div>
            <Label className="mb-1.5 block">Djelatnici</Label>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-1">
              {(["ALL", "SELECTED"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-medium transition",
                    workerMode === mode
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  onClick={() => {
                    setWorkerMode(mode);
                    invalidatePreview();
                  }}
                >
                  {mode === "ALL" ? "Svi djelatnici" : "Samo odabrani"}
                </button>
              ))}
            </div>
            {workerMode === "SELECTED" && (
              <div className="mt-2 flex max-h-28 flex-wrap gap-2 overflow-y-auto rounded-xl bg-muted/20 p-2">
                {workers.map((worker) => {
                  const selected = selectedWorkerIds.includes(worker.id);
                  return (
                    <button
                      key={worker.id}
                      type="button"
                      aria-pressed={selected}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm transition",
                        selected
                          ? "bg-foreground text-background"
                          : "bg-background text-muted-foreground shadow-xs hover:text-foreground",
                      )}
                      onClick={() => toggleWorker(worker.id)}
                    >
                      {worker.user.name ?? `Djelatnik ${worker.id}`}
                    </button>
                  );
                })}
              </div>
            )}
            {selectionMissing && (
              <p className="mt-1.5 text-xs text-destructive">
                Odaberite barem jednog djelatnika.
              </p>
            )}
          </div>

          {presets.length > 0 && (
            <div>
              <Label className="mb-1 block">Iznimke koje ostaju</Label>
              <p className="mb-2 text-xs text-muted-foreground">
                Ne briši dodjele povezane s odabranim predlošcima.
              </p>
              <div className="flex flex-wrap gap-2">
                {presets.map((preset) => {
                  const kept = keepPresetIds.includes(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={kept}
                      className={cn(
                        "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm transition",
                        kept
                          ? "bg-primary/10 text-primary ring-1 ring-primary/30"
                          : "bg-muted/60 text-muted-foreground hover:text-foreground",
                      )}
                      onClick={() => toggleKeptPreset(preset.id)}
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ background: preset.color }}
                      />
                      {preset.name}
                      {!preset.isActive && (
                        <span className="text-[10px] uppercase">arhiviran</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {preview && (
            <div
              className={cn(
                "rounded-xl p-4",
                preview.matchingRules ? "bg-destructive/10" : "bg-muted/50",
              )}
            >
              <p className="font-medium">
                {preview.matchingRules
                  ? `${preview.matchingRules} ${preview.matchingRules === 1 ? "pravilo smjene" : "pravila smjena"} za ${preview.affectedWorkers} djelatnika`
                  : "Nema smjena koje odgovaraju odabiru."}
              </p>
              {rangeDescription && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {rangeDescription}.
                  {preview.range.from
                    ? " Smjene izvan tog razdoblja ostaju sačuvane."
                    : " Ovo uklanja raspored za sve datume."}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Odustani
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={previewing || deleting || invalidSelection}
            onClick={() => void runPreview()}
          >
            {previewing && <LoaderCircle className="animate-spin" />}
            Provjeri
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!preview?.matchingRules || previewing || deleting}
            onClick={() => void remove()}
          >
            {deleting ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
            Trajno ukloni
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PresetPanel({
  presets,
  activePresetId,
  onSelect,
  canManage,
  onChanged,
  compact = false,
}: {
  presets: Preset[];
  activePresetId: number | null;
  onSelect: (id: number | null) => void;
  canManage: boolean;
  onChanged: () => Promise<unknown>;
  compact?: boolean;
}) {
  const [creating, setCreating] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState<number | null>(
    activePresetId,
  );
  const [draft, setDraft] = useState<PresetDraft>(EMPTY_PRESET);
  const [saving, setSaving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [syncPrompt, setSyncPrompt] = useState<PresetSyncPrompt | null>(null);
  const selected =
    presets.find((preset) => preset.id === editingPresetId) ?? null;

  useEffect(() => {
    if (activePresetId && !creating) setEditingPresetId(activePresetId);
  }, [activePresetId, creating]);

  useEffect(() => {
    if (selected && !creating) {
      setDraft({
        name: selected.name,
        startsAt: selected.startsAt,
        endsAt: selected.endsAt,
        color: selected.color,
        isActive: selected.isActive,
        sortOrder: selected.sortOrder,
      });
    }
    setConfirmArchive(false);
  }, [creating, selected]);

  const startCreating = () => {
    setCreating(true);
    setEditingPresetId(null);
    setDraft(EMPTY_PRESET);
    setConfirmArchive(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      const response = await jsonRequest<PresetSaveResponse>(
        creating || !selected
          ? "/api/admin/scheduling/shift-presets"
          : `/api/admin/scheduling/shift-presets/${selected.id}`,
        {
          method: creating || !selected ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      );
      await onChanged();
      setCreating(false);
      setEditingPresetId(response.preset.id);
      if (response.preset.isActive) onSelect(response.preset.id);
      toast.success("Predložak smjene je spremljen.");
      // Changing the times leaves shifts already generated from this template
      // on the old hours; ask before touching them.
      if (response.outOfSync) {
        setSyncPrompt({
          presetId: response.preset.id,
          draft,
          previous: response.outOfSync.previous,
          next: { startsAt: draft.startsAt, endsAt: draft.endsAt },
          shifts: response.outOfSync.shifts,
        });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const syncFutureShifts = async () => {
    if (!syncPrompt) return;
    setSaving(true);
    try {
      const response = await jsonRequest<PresetSaveResponse>(
        `/api/admin/scheduling/shift-presets/${syncPrompt.presetId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...syncPrompt.draft,
            syncFutureShifts: syncPrompt.previous,
          }),
        },
      );
      await onChanged();
      setSyncPrompt(null);
      toast.success(
        `Sinkronizirano ${response.syncedCount} ${
          response.syncedCount === 1 ? "buduća smjena" : "budućih smjena"
        }. Prošle smjene su ostale nepromijenjene.`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Sinkronizacija smjena nije uspjela.",
      );
    } finally {
      setSaving(false);
    }
  };

  const archive = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await jsonRequest(`/api/admin/scheduling/shift-presets/${selected.id}`, {
        method: "DELETE",
      });
      if (activePresetId === selected.id) onSelect(null);
      setEditingPresetId(null);
      setConfirmArchive(false);
      await onChanged();
      toast.success(
        "Predložak je arhiviran. Postojeći rasporedi ostaju sačuvani.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Arhiviranje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const createDefaults = async () => {
    setSaving(true);
    const defaults = [
      {
        ...EMPTY_PRESET,
        name: "Jutarnja",
        startsAt: "07:00",
        endsAt: "15:00",
        color: "#0EA5E9",
      },
      {
        ...EMPTY_PRESET,
        name: "Srednja",
        startsAt: "12:00",
        endsAt: "18:00",
        color: "#8B5CF6",
        sortOrder: 1,
      },
      {
        ...EMPTY_PRESET,
        name: "Večernja",
        startsAt: "15:00",
        endsAt: "23:00",
        color: "#F97316",
        sortOrder: 2,
      },
    ];
    try {
      for (const preset of defaults) {
        await jsonRequest("/api/admin/scheduling/shift-presets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(preset),
        });
      }
      await onChanged();
      toast.success("Dodani su jutarnji, srednji i večernji predložak.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Predlošci nisu dodani.",
      );
      await onChanged();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={cn(compact && "border-0 shadow-none")}>
      {!compact && (
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-5 text-primary" /> Predlošci smjena
              </CardTitle>
              <CardDescription className="mt-1">
                Odabrani predložak koristi se pri povlačenju djelatnika. Kod
                promjene vremena ponudit ćemo sinkronizaciju budućih smjena;
                prošle smjene ostaju nepromijenjene.
              </CardDescription>
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                {presets.length === 0 && (
                  <Button
                    variant="outline"
                    onClick={createDefaults}
                    disabled={saving}
                  >
                    <Sparkles /> Dodaj 3 uobičajene smjene
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={startCreating}
                  disabled={saving}
                >
                  <Plus /> Novi predložak
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
      )}
      <CardContent className={cn("min-w-0 space-y-4", compact && "p-0")}>
        {compact && canManage && (
          <div className="flex flex-col gap-3 rounded-xl bg-muted/35 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Odaberite predložak za uređivanje ili dodajte novi.
            </p>
            <div className="flex flex-wrap gap-2">
              {presets.length === 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={createDefaults}
                  disabled={saving}
                >
                  <Sparkles /> Dodaj 3 uobičajene
                </Button>
              )}
              <Button
                size="sm"
                variant="default"
                onClick={startCreating}
                disabled={saving}
              >
                <Plus /> Novi predložak
              </Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {presets
            .filter((preset) => preset.isActive)
            .map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditingPresetId(preset.id);
                  onSelect(preset.id);
                }}
                className={cn(
                  "flex min-w-0 items-center gap-2 rounded-full bg-muted/60 px-3 py-2 text-left text-sm transition hover:bg-muted",
                  editingPresetId === preset.id &&
                    "bg-primary/10 text-primary ring-1 ring-primary/30",
                )}
              >
                <span
                  className="size-3 rounded-full"
                  style={{ background: preset.color }}
                />
                <span className="min-w-0 truncate">
                  <strong className="font-medium">{preset.name}</strong>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {preset.startsAt}–{preset.endsAt}
                  </span>
                </span>
              </button>
            ))}
        </div>
        {presets.some((preset) => !preset.isActive) && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Uklonjeni (odaberite za vraćanje):</span>
            {presets
              .filter((preset) => !preset.isActive)
              .map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={cn(
                    "rounded-full bg-muted/50 px-2.5 py-1 hover:text-foreground",
                    editingPresetId === preset.id &&
                      "bg-primary/10 text-primary ring-1 ring-primary/30",
                  )}
                  onClick={() => {
                    setCreating(false);
                    setEditingPresetId(preset.id);
                  }}
                >
                  {preset.name}
                </button>
              ))}
          </div>
        )}
        {canManage && (creating || selected) && (
          <div className="min-w-0 space-y-4 rounded-xl bg-muted/35 p-4">
            <div>
              <p className="text-sm font-semibold">
                {creating ? "Novi predložak" : `Uredi: ${selected?.name ?? ""}`}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Promjene vremena primjenjuju se na nove dodjele.
              </p>
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0 sm:col-span-2">
                <Label className="mb-1.5 block text-xs">Naziv</Label>
                <Input
                  value={draft.name}
                  placeholder="npr. Jutarnja"
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                />
              </div>
              <div className="min-w-0">
                <Label className="mb-1.5 block text-xs">Početak</Label>
                <Input
                  type="time"
                  value={draft.startsAt}
                  onChange={(event) =>
                    setDraft({ ...draft, startsAt: event.target.value })
                  }
                />
              </div>
              <div className="min-w-0">
                <Label className="mb-1.5 block text-xs">Kraj</Label>
                <Input
                  type="time"
                  value={draft.endsAt}
                  onChange={(event) =>
                    setDraft({ ...draft, endsAt: event.target.value })
                  }
                />
              </div>
              <div className="min-w-0">
                <Label className="mb-1.5 block text-xs">Boja</Label>
                <Input
                  type="color"
                  value={normalizeHexColor(draft.color, EMPTY_PRESET.color)}
                  className="p-1"
                  onChange={(event) =>
                    setDraft({ ...draft, color: event.target.value })
                  }
                />
              </div>
              <div className="min-w-0">
                <Label className="mb-1.5 block text-xs">Status</Label>
                <label className="flex h-10 items-center gap-2 rounded-md bg-background px-3 text-xs shadow-xs">
                  <Switch
                    checked={draft.isActive}
                    onCheckedChange={(isActive) =>
                      setDraft({ ...draft, isActive })
                    }
                  />
                  {draft.isActive ? "Aktivan" : "Uklonjen"}
                </label>
              </div>
            </div>

            {confirmArchive && selected && (
              <div className="rounded-lg bg-destructive/10 p-3">
                <p className="text-sm font-medium">
                  Ukloniti predložak „{selected.name}”?
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Nestat će s popisa za nove dodjele, ali postojeće smjene
                  ostaju sačuvane. Predložak kasnije možete vratiti.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmArchive(false)}
                    disabled={saving}
                  >
                    Odustani
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => void archive()}
                    disabled={saving}
                  >
                    {saving ? (
                      <LoaderCircle className="animate-spin" />
                    ) : (
                      <Archive />
                    )}
                    Ukloni predložak
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                {selected?.isActive && !creating && !confirmArchive && (
                  <Button
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setConfirmArchive(true)}
                    disabled={saving}
                  >
                    <Archive /> Ukloni predložak
                  </Button>
                )}
              </div>
              <Button
                onClick={() => void save()}
                disabled={
                  saving || !draft.name.trim() || draft.startsAt >= draft.endsAt
                }
              >
                {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
                {selected && !selected.isActive && draft.isActive
                  ? "Vrati i spremi"
                  : "Spremi"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      <Dialog
        open={syncPrompt !== null}
        onOpenChange={(open) => {
          if (!open) setSyncPrompt(null);
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>Uskladiti buduće smjene s predloškom?</DialogTitle>
            <DialogDescription>
              {syncPrompt && (
                <>
                  Pronašli smo {syncPrompt.shifts.length}{" "}
                  {syncPrompt.shifts.length === 1
                    ? "buduću smjenu"
                    : "budućih smjena"}{" "}
                  koje još rade po starom vremenu{" "}
                  <strong>
                    {syncPrompt.previous.startsAt}–{syncPrompt.previous.endsAt}
                  </strong>
                  . Novi predložak glasi{" "}
                  <strong>
                    {syncPrompt.next.startsAt}–{syncPrompt.next.endsAt}
                  </strong>
                  . Prošle smjene i ručno izmijenjene smjene ostaju
                  nepromijenjene.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {syncPrompt && syncPrompt.shifts.length > 0 && (
            <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg bg-muted/50 p-3 text-sm">
              {syncPrompt.shifts.map((shift, index) => (
                <li
                  key={`${shift.workerId}-${shift.dayOfWeek}-${index}`}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="truncate">
                    {shift.workerName ?? `Djelatnik ${shift.workerId}`}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {WEEKDAYS.find((day) => day.id === shift.dayOfWeek)?.short}{" "}
                    · {shift.startsAt}–{shift.endsAt}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setSyncPrompt(null)}
              disabled={saving}
            >
              Zadrži postojeće
            </Button>
            <Button onClick={() => void syncFutureShifts()} disabled={saving}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Repeat2 />}
              Sinkroniziraj buduće smjene
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function RangeAssignmentForm({
  workers,
  presets,
  initialDate,
  activePresetId,
  mutating,
  onAssign,
  compact = false,
}: {
  workers: Worker[];
  presets: Preset[];
  initialDate: string;
  activePresetId: number | null;
  mutating: boolean;
  onAssign: (input: AssignmentInput) => Promise<void>;
  compact?: boolean;
}) {
  const [selectedWorkers, setSelectedWorkers] = useState<number[]>([]);
  const [presetId, setPresetId] = useState<number | null>(activePresetId);
  const [from, setFrom] = useState(initialDate);
  const [scope, setScope] = useState<RangeScope>("WEEK");
  const [customTo, setCustomTo] = useState(addDays(initialDate, 6));
  const [kind, setKind] = useState<"WEEKLY" | "DAILY">("WEEKLY");
  const [interval, setInterval] = useState(1);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);

  useEffect(() => setPresetId(activePresetId), [activePresetId]);
  useEffect(() => {
    setFrom(initialDate);
    setCustomTo(addDays(initialDate, 6));
  }, [initialDate]);

  const effectiveTo =
    scope === "INDEFINITE"
      ? null
      : scope === "DAY"
        ? from
        : scope === "WEEK"
          ? addDays(from, 6)
          : scope === "MONTH"
            ? addMonthsMinusDay(from, 1)
            : scope === "YEAR"
              ? addYearsMinusDay(from, 1)
              : customTo;

  const submit = async () => {
    if (!presetId || selectedWorkers.length === 0) {
      toast.error("Odaberite predložak i najmanje jednog djelatnika.");
      return;
    }
    await onAssign({
      workerIds: selectedWorkers,
      shiftPresetId: presetId,
      effectiveFrom: from,
      effectiveTo,
      recurrenceKind: scope === "DAY" ? "WEEKLY" : kind,
      recurrenceInterval: scope === "DAY" ? 1 : interval,
      daysOfWeek:
        scope === "DAY"
          ? [weekdayForScheduleDate(from)]
          : kind === "WEEKLY"
            ? days
            : [],
    });
  };

  return (
    <Card className={cn(compact && "border-0 shadow-none")}>
      {!compact && (
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarRange className="size-5 text-primary" /> Dodjela za
            razdoblje
          </CardTitle>
          <CardDescription>
            Jednim potezom postavite jednu ili više smjena, uključujući izmjenu
            svaki drugi tjedan ili svaki N-ti dan.
          </CardDescription>
        </CardHeader>
      )}
      <CardContent className="space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <Label>Djelatnici</Label>
            <button
              type="button"
              className="text-xs font-medium text-primary"
              onClick={() =>
                setSelectedWorkers(
                  selectedWorkers.length === workers.length
                    ? []
                    : workers.map((worker) => worker.id),
                )
              }
            >
              {selectedWorkers.length === workers.length
                ? "Poništi sve"
                : "Odaberi sve"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {workers.map((worker) => {
              const selected = selectedWorkers.includes(worker.id);
              return (
                <button
                  key={worker.id}
                  type="button"
                  onClick={() =>
                    setSelectedWorkers((current) =>
                      selected
                        ? current.filter((id) => id !== worker.id)
                        : [...current, worker.id],
                    )
                  }
                  className={cn(
                    "rounded-full border px-3 py-2 text-sm",
                    selected && "border-primary bg-primary/10 text-primary",
                  )}
                >
                  {worker.user.name ?? `Djelatnik ${worker.id}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <Label className="mb-1.5 block text-xs">Predložak smjene</Label>
            <Select
              value={presetId?.toString() ?? ""}
              onValueChange={(value) => setPresetId(Number(value))} items={[...presets.map((preset) => ({ value: preset.id.toString(), label: <>{preset.name} · {preset.startsAt}–{preset.endsAt}</> }))]}
            >
              <SelectTrigger>
                <SelectValue placeholder="Odaberite smjenu" />
              </SelectTrigger>
              <SelectContent>
                {presets.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id.toString()}>
                    {preset.name} · {preset.startsAt}–{preset.endsAt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5 block text-xs">Početni datum</Label>
            <Input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div>
            <Label className="mb-1.5 block text-xs">Trajanje plana</Label>
            <Select
              value={scope}
              onValueChange={(value: RangeScope) => setScope(value)} items={[{ value: "DAY", label: <>Jedan dan</> }, { value: "WEEK", label: <>Jedan tjedan</> }, { value: "MONTH", label: <>Jedan mjesec</> }, { value: "YEAR", label: <>Jedna godina</> }, { value: "CUSTOM", label: <>Prilagođeni završetak</> }, { value: "INDEFINITE", label: <>Bez završnog datuma</> }]}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DAY">Jedan dan</SelectItem>
                <SelectItem value="WEEK">Jedan tjedan</SelectItem>
                <SelectItem value="MONTH">Jedan mjesec</SelectItem>
                <SelectItem value="YEAR">Jedna godina</SelectItem>
                <SelectItem value="CUSTOM">Prilagođeni završetak</SelectItem>
                <SelectItem value="INDEFINITE">Bez završnog datuma</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {scope === "CUSTOM" ? (
            <div>
              <Label className="mb-1.5 block text-xs">Završni datum</Label>
              <Input
                type="date"
                min={from}
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </div>
          ) : (
            <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
              <span className="block text-xs text-muted-foreground">
                Vrijedi do
              </span>
              {effectiveTo ? dateLabel(effectiveTo) : "Neograničeno"}
            </div>
          )}
        </div>

        {scope !== "DAY" && (
          <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 lg:grid-cols-[220px_180px_1fr]">
            <div>
              <Label className="mb-1.5 block text-xs">Vrsta ponavljanja</Label>
              <Select
                value={kind}
                onValueChange={(value: "WEEKLY" | "DAILY") => setKind(value)} items={[{ value: "WEEKLY", label: <>Odabrani dani u tjednu</> }, { value: "DAILY", label: <>Svaki broj dana</> }]}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEEKLY">Odabrani dani u tjednu</SelectItem>
                  <SelectItem value="DAILY">Svaki broj dana</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-xs">
                {kind === "WEEKLY" ? "Svakih N tjedana" : "Svakih N dana"}
              </Label>
              <Input
                type="number"
                min={1}
                max={kind === "WEEKLY" ? 52 : 365}
                value={interval}
                onChange={(event) =>
                  setInterval(Math.max(1, Number(event.target.value) || 1))
                }
              />
            </div>
            {kind === "WEEKLY" && (
              <div>
                <Label className="mb-1.5 block text-xs">Dani</Label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => (
                    <label
                      key={day.id}
                      className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-xs"
                    >
                      <Switch
                        checked={days.includes(day.id)}
                        onCheckedChange={(checked) =>
                          setDays((current) =>
                            checked
                              ? [...new Set([...current, day.id])]
                              : current.filter((id) => id !== day.id),
                          )
                        }
                      />
                      {day.short}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-xl bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {interval === 2
              ? kind === "WEEKLY"
                ? "Smjena će se izmjenjivati svaki drugi tjedan."
                : "Smjena će se pojaviti svaki drugi dan."
              : "Sva pravila ostaju povezana s postojećim rasporedom djelatnika."}
          </p>
          <Button
            onClick={submit}
            disabled={
              mutating ||
              !presetId ||
              !selectedWorkers.length ||
              (kind === "WEEKLY" && scope !== "DAY" && !days.length) ||
              Boolean(effectiveTo && effectiveTo < from)
            }
          >
            {mutating ? <LoaderCircle className="animate-spin" /> : <Plus />}
            Dodijeli smjene
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
