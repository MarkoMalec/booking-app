"use client";

import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
} from "~/components/ui/responsive-modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { cn } from "~/lib/utils";

export type ShiftTemplateRecord = {
  id: number;
  name: string;
  startsAt: string;
  endsAt: string;
  color: string;
  isActive: boolean;
  sortOrder: number;
};

type Draft = Pick<ShiftTemplateRecord, "name" | "startsAt" | "endsAt" | "color">;

/** Changed times leave future shifts on the old times until the user moves them. */
type OutOfSync = { preset: ShiftTemplateRecord; previous: { startsAt: string; endsAt: string }; count: number };

const API = "/api/admin/scheduling/shift-presets";
const SWATCHES = ["#D5A84B", "#315744", "#9AB9AE", "#A75A3C", "#D86F3D", "#3E5668", "#7C5CBF", "#C2417A"];
const EMPTY: Draft = { name: "", startsAt: "09:00", endsAt: "17:00", color: SWATCHES[0]! };
const hours = new Intl.NumberFormat("hr-HR", { maximumFractionDigits: 1 });

function clockMinutes(value: string) {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

function timeRange(template: Pick<ShiftTemplateRecord, "startsAt" | "endsAt">) {
  const strip = (value: string) => value.replace(/^0(\d)/, "$1");
  return `${strip(template.startsAt)}–${strip(template.endsAt)}`;
}

async function jsonRequest<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Spremanje nije uspjelo.");
  return body as T;
}

function TemplateForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: Draft;
  submitLabel: string;
  onSubmit: (draft: Draft) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) return setError("Upišite naziv smjene.");
    if (draft.startsAt >= draft.endsAt) return setError("Smjena mora završiti nakon početka, istog dana.");
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ ...draft, name: draft.name.trim() });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Spremanje nije uspjelo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border bg-muted/30 p-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <Label htmlFor="template-name">Naziv</Label>
          <Input
            id="template-name"
            value={draft.name}
            maxLength={80}
            placeholder="npr. Jutarnja"
            autoFocus
            onChange={(event) => update({ name: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="template-start">Početak</Label>
          <Input
            id="template-start"
            type="time"
            step={300}
            required
            value={draft.startsAt}
            onChange={(event) => update({ startsAt: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="template-end">Kraj</Label>
          <Input
            id="template-end"
            type="time"
            step={300}
            required
            value={draft.endsAt}
            onChange={(event) => update({ endsAt: event.target.value })}
          />
        </div>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Boja</legend>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Boja ${color}`}
              aria-pressed={draft.color.toLowerCase() === color.toLowerCase()}
              onClick={() => update({ color })}
              className={cn(
                "size-8 rounded-full border-2 border-background ring-offset-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                draft.color.toLowerCase() === color.toLowerCase() && "ring-2 ring-foreground",
              )}
              style={{ background: color }}
            />
          ))}
          <label className="flex h-8 cursor-pointer items-center gap-2 rounded-full border px-2.5 text-xs text-muted-foreground">
            <input
              type="color"
              value={draft.color}
              onChange={(event) => update({ color: event.target.value.toUpperCase() })}
              className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
            />
            Druga boja
          </label>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Odustani
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Spremanje…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function TemplateRow({
  template,
  children,
}: {
  template: ShiftTemplateRecord;
  children: React.ReactNode;
}) {
  const minutes = clockMinutes(template.endsAt) - clockMinutes(template.startsAt);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <span
        aria-hidden="true"
        className="h-9 w-1.5 shrink-0 rounded-full"
        style={{ background: template.color }}
      />
      <div className="min-w-[10rem] flex-1">
        <p className="truncate font-medium">{template.name}</p>
        <p className="text-sm text-muted-foreground">
          {timeRange(template)} · {hours.format(minutes / 60)} h
        </p>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">{children}</div>
    </li>
  );
}

/**
 * Templates are edited where they are used: in a modal over the planner, on
 * the planner's own list, so a new template is offered as soon as it exists.
 */
export function ShiftTemplatesDialog({
  open,
  onOpenChange,
  templates,
  setTemplates,
  onShiftsChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: ShiftTemplateRecord[];
  setTemplates: Dispatch<SetStateAction<ShiftTemplateRecord[]>>;
  /** Planned shifts moved to a template's new times; the planner should reload. */
  onShiftsChanged: () => void;
}) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [outOfSync, setOutOfSync] = useState<OutOfSync | null>(null);
  const [busy, setBusy] = useState(false);

  const active = templates
    .filter((template) => template.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "hr"));
  const archived = templates.filter((template) => !template.isActive);

  const replace = (preset: ShiftTemplateRecord) =>
    setTemplates((current) => current.map((item) => (item.id === preset.id ? preset : item)));

  const patch = async (template: ShiftTemplateRecord, changes: Partial<ShiftTemplateRecord>) => {
    const next = { ...template, ...changes };
    const body = await jsonRequest<{
      preset: ShiftTemplateRecord;
      outOfSync: { previous: { startsAt: string; endsAt: string }; shifts: unknown[] } | null;
    }>(`${API}/${template.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: next.name,
        startsAt: next.startsAt,
        endsAt: next.endsAt,
        color: next.color,
        sortOrder: next.sortOrder,
        isActive: next.isActive,
      }),
    });
    replace(body.preset);
    if (body.outOfSync?.shifts.length) {
      setOutOfSync({ preset: body.preset, previous: body.outOfSync.previous, count: body.outOfSync.shifts.length });
    }
    return body.preset;
  };

  const run = async (task: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await task();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Spremanje nije uspjelo.");
    } finally {
      setBusy(false);
    }
  };

  const create = async (draft: Draft) => {
    const sortOrder = Math.max(-1, ...templates.map((template) => template.sortOrder)) + 1;
    const body = await jsonRequest<{ preset: ShiftTemplateRecord }>(API, {
      method: "POST",
      body: JSON.stringify({ ...draft, sortOrder }),
    });
    setTemplates((current) => [...current, body.preset]);
    setEditing(null);
    toast.success("Predložak je dodan.");
  };

  const move = (index: number, direction: -1 | 1) => {
    const other = active[index + direction];
    const template = active[index];
    if (!other || !template) return;
    // Renumber the whole list so equal sort orders cannot keep two templates tied.
    const reordered = [...active];
    reordered[index] = other;
    reordered[index + direction] = template;
    void run(async () => {
      for (const [position, item] of reordered.entries()) {
        if (item.sortOrder !== position) await patch(item, { sortOrder: position });
      }
    });
  };

  const syncFuture = (sync: OutOfSync) =>
    run(async () => {
      const body = await jsonRequest<{ syncedCount: number; preset: ShiftTemplateRecord }>(
        `${API}/${sync.preset.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: sync.preset.name,
            startsAt: sync.preset.startsAt,
            endsAt: sync.preset.endsAt,
            color: sync.preset.color,
            sortOrder: sync.preset.sortOrder,
            isActive: sync.preset.isActive,
            syncFutureShifts: sync.previous,
          }),
        },
      );
      setOutOfSync(null);
      onShiftsChanged();
      toast.success(`Ažurirano budućih smjena: ${body.syncedCount}.`);
    });

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setEditing(null);
          setOutOfSync(null);
        }
        onOpenChange(next);
      }}
    >
      <ResponsiveModalContent side="bottom" className="max-h-[88dvh] space-y-5 lg:max-w-2xl">
        <ResponsiveModalHeader className="pr-8 text-left">
          <ResponsiveModalTitle>Predlošci smjena</ResponsiveModalTitle>
          <ResponsiveModalDescription>
            Smjene koje se nude u planeru, redom kojim su ovdje poredane. Vrijede samo za ovu lokaciju.
          </ResponsiveModalDescription>
        </ResponsiveModalHeader>

        {outOfSync && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100"
          >
            <p>
              <strong>{outOfSync.preset.name}</strong> sada traje {timeRange(outOfSync.preset)}, a{" "}
              {outOfSync.count} budućih smjena još ima staro vrijeme {timeRange(outOfSync.previous)}.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOutOfSync(null)} disabled={busy}>
                Ostavi
              </Button>
              <Button size="sm" onClick={() => void syncFuture(outOfSync)} disabled={busy}>
                Prebaci na novo vrijeme
              </Button>
            </div>
          </div>
        )}

        <section className="space-y-3">
          {editing === "new" ? (
            <TemplateForm
              initial={{ ...EMPTY, color: SWATCHES[active.length % SWATCHES.length]! }}
              submitLabel="Dodaj predložak"
              onSubmit={create}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <Button type="button" variant="outline" className="w-full border-dashed" onClick={() => setEditing("new")}>
              <Plus className="size-4" />
              Novi predložak
            </Button>
          )}
          {active.length === 0 && editing !== "new" ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Još nema predložaka. Dodajte smjene koje se ponavljaju, npr. jutarnju i popodnevnu.
            </p>
          ) : (
            <ul className="divide-y">
              {active.map((template, index) =>
                editing === template.id ? (
                  <li key={template.id} className="py-3">
                    <TemplateForm
                      initial={template}
                      submitLabel="Spremi"
                      onSubmit={async (draft) => {
                        await patch(template, draft);
                        setEditing(null);
                        toast.success("Predložak je spremljen.");
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  </li>
                ) : (
                  <TemplateRow key={template.id} template={template}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Pomakni ${template.name} gore`}
                      disabled={busy || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Pomakni ${template.name} dolje`}
                      disabled={busy || index === active.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setEditing(template.id)}>
                      <Pencil className="size-4" />
                      Uredi
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          async () => {
                            await jsonRequest(`${API}/${template.id}`, { method: "DELETE" });
                            replace({ ...template, isActive: false });
                          },
                          "Predložak je arhiviran. Postojeće smjene ostaju.",
                        )
                      }
                    >
                      <Archive className="size-4" />
                      Arhiviraj
                    </Button>
                  </TemplateRow>
                ),
              )}
            </ul>
          )}
        </section>

        {archived.length > 0 && (
          <section className="space-y-1 border-t pt-4">
            <h3 className="text-sm font-semibold">Arhivirano</h3>
            <p className="text-sm text-muted-foreground">
              Ne nude se u planeru. Smjene koje su već dodijeljene ostaju u rasporedu.
            </p>
            <ul className="divide-y">
              {archived.map((template) => (
                <TemplateRow key={template.id} template={template}>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void run(() => patch(template, { isActive: true }), "Predložak je vraćen.")}
                  >
                    <RotateCcw className="size-4" />
                    Vrati
                  </Button>
                </TemplateRow>
              ))}
            </ul>
          </section>
        )}
      </ResponsiveModalContent>
    </ResponsiveModal>
  );
}
