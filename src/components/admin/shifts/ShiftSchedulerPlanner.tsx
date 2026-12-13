"use client";

import { useCallback, useMemo, useRef, useState, type SetStateAction } from "react";
import {
  ShiftScheduler,
  type Shift,
  type ShiftAbsence,
  type ShiftDraft,
  type ShiftOpeningHours,
  type ShiftSchedulerLabels,
  type ShiftSeriesScope,
  type ShiftTemplate,
  type ShiftWorker,
} from "@sloth-scheduler/react";
import { Settings2 } from "lucide-react";
import toast from "react-hot-toast";
import { PageContainer } from "~/components/admin/page/PageContainer";
import { PageHeader } from "~/components/admin/page/PageHeader";
import {
  ShiftTemplatesDialog,
  type ShiftTemplateRecord,
} from "~/components/admin/shifts/ShiftTemplatesDialog";
import type { ShiftPlannerData } from "~/lib/scheduling/planner";
import {
  effectiveShiftRulesForDate,
  formatScheduleDate,
  weekdayForScheduleDate,
} from "~/lib/scheduling/shiftRecurrence";

type Rule = ShiftPlannerData["shifts"][number];
type Occurrence = Shift<{ rule: Rule }>;

const API = "/api/admin/scheduling/shift-assignments";
const number = new Intl.NumberFormat("hr-HR", { maximumFractionDigits: 1 });

const ABSENCE_LABELS: Record<ShiftPlannerData["absences"][number]["type"], string> = {
  VACATION: "Godišnji odmor",
  SICKNESS: "Bolovanje",
  TIME_OFF: "Slobodan dan",
  TRAINING: "Edukacija",
};

const LABELS: Partial<ShiftSchedulerLabels> = {
  day: "Dan",
  loading: "Učitavanje smjena",
  twoWeeks: "2 tjedna",
  dayField: "Dan",
  unavailable: "Radije ne bi radio",
  openShifts: "Otvorene smjene",
  openShiftShort: "Otvorena",
  choosePerson: "Odaberite djelatnika…",
  monthHint: "Kliknite dan da dodate djelatnika, ili kliknite datum za detaljno planiranje. Povucite smjenu na drugi dan da je premjestite, uz Alt (⌥) da je kopirate.",
  unassigned: "Nedodijeljeno (otvorena smjena)",
  status: "Status",
  draft: "Nacrt",
  published: "Objavljeno",
  locked: "Zaključano",
  repeat: "Ponavljanje",
  doesNotRepeat: "Ne ponavlja se",
  until: "Do",
  applyTo: "Primijeni na",
  scopeOccurrence: "Samo ovaj dan",
  scopeFollowing: "Ovaj i sljedeće",
  scopeSeries: "Cijeli niz",
  copyPreviousTwoWeeks: "Kopiraj prošla 2 tjedna",
  onLockedDay: "Ovaj dan je zaključan.",
  required: "Ispunite obavezna polja.",
  prefersNotToWork: (label) => `Radije ne bi radio: ${label}`,
  shortfall: (item) => `Fali ${item.missing} ${item.start}–${item.end}`,
  openShiftCount: (count) => `Otvorenih: ${count}`,
  publish: (count) => `Objavi ${count}`,
  repeatEvery: (frequency, interval) =>
    frequency === "daily"
      ? interval === 1
        ? "Svaki dan"
        : `Svakih ${interval} dana`
      : interval === 1
        ? "Svaki tjedan"
        : `Svaka ${interval} tjedna`,
  week: "Tjedan",
  month: "Mjesec",
  today: "Danas",
  previous: "Prethodno razdoblje",
  next: "Sljedeće razdoblje",
  chooseDate: "Odaberite datum",
  fullscreen: "Cijeli zaslon",
  exitFullscreen: "Izađi iz cijelog zaslona",
  worker: "Djelatnik",
  total: "Sati",
  coverage: "Pokrivenost",
  closed: "Zatvoreno",
  absence: "Odsutnost",
  shift: "Smjena",
  addShift: "Dodaj smjenu",
  editShift: "Uredi smjenu",
  customTime: "Prilagođeno vrijeme",
  start: "Početak",
  end: "Kraj",
  breakMinutes: "Pauza (min)",
  note: "Napomena",
  moveTo: "Djelatnik",
  save: "Spremi",
  delete: "Obriši",
  confirmDelete: "Potvrdi brisanje",
  cancel: "Odustani",
  close: "Zatvori",
  copyPreviousWeek: "Kopiraj prošli tjedan",
  nothingToCopy: "Iz prošlog razdoblja nema smjena koje ovdje stanu.",
  covered: "Pokriveno",
  nobodyScheduled: "Nitko ne radi",
  noWorkers: "Na ovoj lokaciji još nema djelatnika.",
  dragHint:
    "Povucite smjenu u drugo polje da je premjestite, uz Alt (⌥) da je kopirate. Povlačenjem preko više praznih dana planirate ih odjednom.",
  overlap: "Preklapa se s drugom smjenom.",
  onAbsence: "Djelatnik je taj dan odsutan.",
  onClosedDay: "Lokacija je taj dan zatvorena.",
  onePerDay: "Djelatnik taj dan već ima smjenu.",
  invalidTime: "Unesite ispravno vrijeme početka i kraja.",
  shortRest: (hours) => `Manje od ${number.format(hours)} h odmora prije ove smjene.`,
  overTarget: "Iznad ugovorenih sati",
  staffCount: (count) =>
    count === 1 ? "1 osoba" : count >= 2 && count <= 4 ? `${count} osobe` : `${count} osoba`,
  needsStaff: (count) => `Potrebno ${count}`,
  gap: (range) => `Prazno ${range.start}–${range.end}`,
  rangeOfDays: (count) => `${count} dana`,
  hours: (minutes) => `${number.format(minutes / 60)} h`,
  copiedShifts: (count) => `Kopirano smjena: ${count}.`,
};

function addDays(date: string, amount: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return formatScheduleDate(value);
}

function clockMinutes(value: string) {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

function isOneDayRule(rule: Rule) {
  return (
    rule.effectiveFrom != null &&
    rule.effectiveTo != null &&
    formatScheduleDate(rule.effectiveFrom) === formatScheduleDate(rule.effectiveTo)
  );
}

const API_SCOPES: Record<ShiftSeriesScope, "OCCURRENCE" | "FUTURE" | "SERIES"> = {
  occurrence: "OCCURRENCE",
  following: "FUTURE",
  series: "SERIES",
};

/** One shift per worker and day, resolved the way the booking engine reads the rules. */
function expandRules(data: ShiftPlannerData): Occurrence[] {
  const byWorker = new Map<number, Rule[]>();
  for (const rule of data.shifts) {
    byWorker.set(rule.workerId, [...(byWorker.get(rule.workerId) ?? []), rule]);
  }
  const result: Occurrence[] = [];
  for (let date = data.from; date <= data.to; date = addDays(date, 1)) {
    for (const rules of byWorker.values()) {
      for (const rule of effectiveShiftRulesForDate(rules, date)) {
        result.push({
          id: `${rule.id}:${date}`,
          workerId: rule.workerId,
          date,
          start: rule.startsAt,
          end: rule.endsAt,
          templateId: rule.shiftPreset?.isActive ? rule.shiftPresetId : null,
          title: rule.shiftPreset?.name ?? null,
          color: rule.shiftPreset?.color ?? null,
          // shortcut: inherited worker breaks are not loaded here, so only custom breaks count.
          breakMinutes:
            rule.breakMode === "CUSTOM"
              ? rule.breaks.reduce(
                  (total, entry) => total + clockMinutes(entry.endsAt) - clockMinutes(entry.startsAt),
                  0,
                )
              : 0,
          note: rule.note,
          // One-day plans stand alone; anything longer is a series the editor asks about.
          seriesId: isOneDayRule(rule) ? null : rule.id,
          data: { rule },
        });
      }
    }
  }
  return result;
}

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Zahtjev nije uspio.");
  return body as T;
}

export function ShiftSchedulerPlanner({
  locationName,
  today,
  initialData,
}: {
  locationName: string;
  today: string;
  initialData: ShiftPlannerData;
}) {
  const [data, setData] = useState(initialData);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const setPresets = useCallback(
    (update: SetStateAction<ShiftTemplateRecord[]>) =>
      setData((current) => ({
        ...current,
        presets: typeof update === "function" ? update(current.presets) : update,
      })),
    [],
  );
  const [shifts, setShifts] = useState(() => expandRules(initialData));
  const rangeRef = useRef({ from: initialData.from, to: initialData.to });
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const loadIdRef = useRef(0);
  const rangeLoadRef = useRef<Promise<unknown>>(undefined);

  const presets = useMemo(() => data.presets.filter((preset) => preset.isActive), [data.presets]);
  const templates = useMemo<ShiftTemplate[]>(
    () =>
      presets.map((preset) => ({
        id: preset.id,
        name: preset.name,
        start: preset.startsAt,
        end: preset.endsAt,
        color: preset.color,
      })),
    [presets],
  );
  const workers = useMemo<ShiftWorker[]>(
    () =>
      data.workers.map((worker) => ({
        id: worker.id,
        name: worker.user.name ?? "Djelatnik",
        avatarUrl: worker.user.image,
        color: worker.color,
      })),
    [data.workers],
  );
  const absences = useMemo<ShiftAbsence[]>(
    () =>
      data.absences.map((absence) => ({
        id: absence.id,
        workerId: absence.workerId,
        startDate: absence.startDate,
        endDate: absence.endDate,
        // An empty reason should fall back to the type, so not `??`.
        label: absence.reason?.trim() ? absence.reason.trim() : ABSENCE_LABELS[absence.type],
      })),
    [data.absences],
  );
  const openingHours = useCallback(
    (date: string): ShiftOpeningHours | null | undefined => {
      if (data.closedDates.some((closure) => closure.date === date)) return null;
      const hours = data.openingHours.find(
        (entry) => entry.dayOfWeek === weekdayForScheduleDate(date),
      );
      if (!hours) return undefined;
      return hours.isClosed ? null : { start: hours.opensAt, end: hours.closesAt };
    },
    [data.closedDates, data.openingHours],
  );

  const load = useCallback(async () => {
    const id = ++loadIdRef.current;
    const { from, to } = rangeRef.current;
    const next = await jsonRequest<ShiftPlannerData>(`${API}?from=${from}&to=${to}`);
    // A newer navigation may have started while this one was in flight.
    if (id !== loadIdRef.current) return next;
    setData(next);
    setShifts(expandRules(next));
    return next;
  }, []);

  /** Saves run one at a time, then the grid reloads to show what the server stored. */
  const enqueue = useCallback(
    (task: () => Promise<unknown>) => {
      queueRef.current = queueRef.current
        .then(task)
        .catch((error: unknown) =>
          toast.error(error instanceof Error ? error.message : "Spremanje nije uspjelo."),
        )
        .then(() => load())
        .catch(() => toast.error("Planer se nije uspio osvježiti."));
    },
    [load],
  );

  const patchRule = (rule: Rule, date: string, draft: ShiftDraft, scope: ShiftSeriesScope) =>
    jsonRequest(`${API}/${rule.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        occurrenceDate: date,
        scope: API_SCOPES[scope],
        startsAt: draft.start,
        endsAt: draft.end,
        note: draft.note ?? "",
        breakMode: rule.breakMode,
        breaks:
          rule.breakMode === "CUSTOM"
            ? rule.breaks.map((entry) => ({
                startsAt: entry.startsAt,
                endsAt: entry.endsAt,
                label: entry.label ?? "Pauza",
              }))
            : [],
      }),
    });

  const deleteRule = (rule: Rule, date: string, scope: ShiftSeriesScope) =>
    jsonRequest(`${API}/${rule.id}?date=${date}&scope=${API_SCOPES[scope]}`, { method: "DELETE" });

  /**
   * The API plans from a template, as one day or a repeating pattern; a custom
   * time is applied to the new plan afterwards.
   */
  const createPlan = async (
    draft: ShiftDraft,
    pattern: { kind: "WEEKLY" | "DAILY"; interval: number; until: string | null } | null,
  ) => {
    if (draft.workerId == null) throw new Error("Otvorene smjene još nisu podržane.");
    const preset =
      presets.find((candidate) => String(candidate.id) === String(draft.templateId)) ??
      presets.find((candidate) => candidate.startsAt === draft.start && candidate.endsAt === draft.end) ??
      presets[0];
    if (!preset) throw new Error("Prvo dodajte predložak smjene.");
    await jsonRequest(API, {
      method: "POST",
      body: JSON.stringify({
        workerIds: [Number(draft.workerId)],
        shiftPresetId: preset.id,
        effectiveFrom: draft.date,
        effectiveTo: pattern ? pattern.until : draft.date,
        recurrenceKind: pattern?.kind ?? "WEEKLY",
        recurrenceInterval: pattern?.interval ?? 1,
        daysOfWeek: [weekdayForScheduleDate(draft.date)],
      }),
    });
    if (preset.startsAt === draft.start && preset.endsAt === draft.end && !draft.note) return;
    const fresh = await load();
    const created = expandRules(fresh).find(
      (shift) => String(shift.workerId) === String(draft.workerId) && shift.date === draft.date,
    );
    if (created?.data) {
      await patchRule(created.data.rule, draft.date, draft, pattern ? "following" : "occurrence");
    }
  };

  /** The rule's own repeat pattern, from `from` on, for recreating part of a series. */
  const patternOf = (rule: Rule) => ({
    kind: rule.recurrenceKind,
    interval: rule.recurrenceInterval,
    until: rule.effectiveTo ? formatScheduleDate(rule.effectiveTo) : null,
  });

  return (
    <PageContainer>
      <PageHeader
        destination="shifts"
        eyebrow={locationName}
        description="Tko radi kada. Kliknite prazno polje za dodavanje smjene, a smjenu za izmjenu."
      />
      <ShiftScheduler<unknown, { rule: Rule }>
        workers={workers}
        shifts={shifts}
        templates={templates}
        absences={absences}
        openingHours={openingHours}
        minRestHours={11}
        locale="hr-HR"
        timeZone={data.timezone}
        defaultDate={today}
        labels={LABELS}
        ariaLabel="Planer smjena"
        views={["day", "week", "two-weeks", "month"]}
        defaultView="week"
        showBreakField={false}
        toolbarActions={
          <button
            type="button"
            className="rrs-shift-toolbar-action"
            aria-label="Predlošci smjena"
            aria-haspopup="dialog"
            title="Predlošci smjena"
            onClick={() => setTemplatesOpen(true)}
          >
            <Settings2 aria-hidden="true" />
            <span>Predlošci</span>
          </button>
        }
        validateShift={(draft) =>
          draft.end <= draft.start
            ? { valid: false, reason: "Smjena mora završiti istog dana." }
            : presets.length === 0
              ? { valid: false, reason: "Prvo dodajte predložak smjene." }
              : true
        }
        onVisibleRangeChange={({ startDate, endDate }) => {
          // One extra week back keeps "copy last week" and rest warnings accurate.
          const next = { from: addDays(startDate, -7), to: endDate };
          if (next.from === rangeRef.current.from && next.to === rangeRef.current.to) {
            return rangeLoadRef.current;
          }
          rangeRef.current = next;
          // Returned so the planner shows skeletons until the shifts arrive.
          rangeLoadRef.current = load().catch(() => toast.error("Smjene se nisu učitale."));
          return rangeLoadRef.current;
        }}
        onShiftsCreate={(drafts) => {
          setShifts((current) => [
            ...current,
            ...drafts.map((draft, index) => ({ ...draft, id: `pending-${Date.now()}-${index}` })),
          ]);
          enqueue(async () => {
            for (const draft of drafts) {
              const repeat = draft.recurrence;
              await createPlan(
                draft,
                repeat
                  ? {
                      kind: repeat.frequency === "daily" ? "DAILY" : "WEEKLY",
                      interval: repeat.interval,
                      until: repeat.until ?? null,
                    }
                  : null,
              );
            }
          });
        }}
        onShiftChange={(shift, next, _reason, { scope }) => {
          const rule = (shift as Occurrence).data?.rule;
          if (!rule) return;
          const otherWorker = String(next.workerId) !== String(shift.workerId);
          const otherDay = next.date !== shift.date;
          const newTemplate =
            next.templateId != null && String(next.templateId) !== String(shift.templateId);
          enqueue(async () => {
            if (scope === "occurrence") {
              if (otherWorker || otherDay) {
                // Create first: if it fails, the original day stays planned.
                await createPlan(next, null);
                await deleteRule(rule, shift.date, "occurrence");
              } else if (newTemplate) {
                // A newer one-day plan replaces whatever the day had before.
                await createPlan(next, null);
              } else {
                await patchRule(rule, shift.date, next, "occurrence");
              }
              return;
            }
            if (otherWorker || newTemplate) {
              // Template and person are fixed per rule: plan the rest of the series anew, then end the old one.
              const from =
                scope === "series" && rule.effectiveFrom ? formatScheduleDate(rule.effectiveFrom) : shift.date;
              await createPlan({ ...next, date: from }, patternOf(rule));
              await deleteRule(rule, shift.date, scope);
              return;
            }
            await patchRule(rule, shift.date, next, scope);
          });
        }}
        onShiftDelete={(shift, { scope }) => {
          setShifts((current) => current.filter((item) => item.id !== shift.id));
          const rule = (shift as Occurrence).data?.rule;
          if (!rule) return;
          enqueue(() => deleteRule(rule, shift.date, scope));
        }}
      />
      <ShiftTemplatesDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        templates={data.presets}
        setTemplates={setPresets}
        onShiftsChanged={() => void load().catch(() => toast.error("Planer se nije uspio osvježiti."))}
      />
    </PageContainer>
  );
}
