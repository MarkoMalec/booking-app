"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Clock3, Pencil, Plus, Scissors, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { cn } from "~/lib/utils";
import { EmptyHint, SaveButton, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardService, WizardStepProps } from "../types";

/** The lengths almost every first service turns out to be. */
const QUICK_DURATIONS = [15, 30, 45, 60, 90, 120] as const;

type Draft = { name: string; duration: number; price: string };

const EMPTY_DRAFT: Draft = { name: "", duration: 60, price: "" };

/**
 * The service catalogue, cut down to the three fields a booking cannot happen
 * without: what it is called, how long it takes, what it costs. Categories,
 * descriptions and per-location overrides all exist — on the real settings
 * page, where somebody who wants them will go looking.
 */
export function ServicesStep({ data, done, onSaved }: WizardStepProps) {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(data.services.length === 0);

  const reset = () => {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setFormOpen(false);
  };

  const startEdit = (service: WizardService) => {
    setEditingId(service.id);
    setDraft({
      name: service.name,
      duration: service.duration,
      price: String(service.price),
    });
    setFormOpen(true);
  };

  const save = async () => {
    const name = draft.name.trim();
    if (name.length < 2) {
      toast.error("Upišite naziv usluge (barem 2 znaka).");
      return;
    }
    const price = Number(draft.price.replace(",", "."));
    if (draft.price.trim() && (Number.isNaN(price) || price < 0)) {
      toast.error("Cijena mora biti broj, npr. 25.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        editingId ? `/api/admin/services/${editingId}` : "/api/admin/services",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            description: "",
            duration: draft.duration,
            price: draft.price.trim() ? price : 0,
            categoryId: null,
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(
        editingId ? "Usluga je spremljena." : `Usluga „${name}” je dodana.`,
      );
      reset();
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StepStateBanner
        done={done}
        doneLabel={`Imate ${data.services.length} ${data.services.length === 1 ? "uslugu" : "usluge"} u ponudi.`}
        openLabel="Još nema nijedne usluge. Bez usluge klijent nema što rezervirati."
      />

      {data.services.length > 0 ? (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {data.services.map((service) => (
            <li
              key={service.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
            >
              <Scissors
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="min-w-0 flex-1 font-medium">{service.name}</span>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock3 className="size-3.5" aria-hidden />
                {service.duration} min
              </span>
              <span className="w-24 text-right text-sm tabular-nums text-muted-foreground">
                {formatPrice(service.price, data.currency)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => startEdit(service)}
                disabled={saving}
              >
                <Pencil className="size-4" />
                <span className="sr-only sm:not-sr-only">Uredi</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyHint>
          Popis usluga je prazan. Dodajte prvu — npr. „Šišanje” ili „Manikura”.
        </EmptyHint>
      )}

      {formOpen ? (
        <div className="space-y-5 rounded-xl border bg-muted/20 p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold">
              {editingId ? "Uredi uslugu" : "Nova usluga"}
            </h3>
            {data.services.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={reset}
                disabled={saving}
              >
                <X className="size-4" />
                Odustani
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="wizard-service-name">Naziv usluge</Label>
            <Input
              id="wizard-service-name"
              value={draft.name}
              autoComplete="off"
              placeholder="npr. Šišanje"
              className="h-11 text-base"
              disabled={saving}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
            <p className="text-xs text-muted-foreground">
              Ovo klijent vidi pri rezervaciji.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Koliko traje?</Label>
            <div className="flex flex-wrap gap-2">
              {QUICK_DURATIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  disabled={saving}
                  onClick={() => setDraft({ ...draft, duration: minutes })}
                  className={cn(
                    "h-11 rounded-lg border px-4 text-sm font-medium transition-colors",
                    draft.duration === minutes
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background hover:bg-muted",
                  )}
                >
                  {minutes} min
                </button>
              ))}
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="sr-only">Vlastito trajanje u minutama</span>
                <Input
                  type="number"
                  min={5}
                  max={1440}
                  step={5}
                  inputMode="numeric"
                  value={draft.duration}
                  disabled={saving}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      duration: Number(event.target.value) || 0,
                    })
                  }
                  className="h-11 w-24 text-base tabular-nums"
                />
                min
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Trajanje određuje koliko je termin dug u kalendaru.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="wizard-service-price">
              Cijena{" "}
              <span className="font-normal text-muted-foreground">
                (nije obavezna)
              </span>
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="wizard-service-price"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={draft.price}
                disabled={saving}
                className="h-11 w-40 text-base tabular-nums"
                onChange={(event) =>
                  setDraft({ ...draft, price: event.target.value })
                }
              />
              <span className="text-sm text-muted-foreground">
                {data.currency}
              </span>
            </div>
          </div>

          <SaveButton saving={saving} onClick={save}>
            {editingId ? "Spremi promjene" : "Dodaj uslugu"}
          </SaveButton>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            setDraft(EMPTY_DRAFT);
            setEditingId(null);
            setFormOpen(true);
          }}
        >
          <Plus className="size-4" />
          Dodaj još jednu uslugu
        </Button>
      )}

      <StepHint>
        Za brisanje usluga, kategorije i cijene po lokaciji otvorite punu
        stranicu usluga — poveznica je odmah ispod.
      </StepHint>
    </div>
  );
}

function formatPrice(price: number, currency: string) {
  if (!price) return "—";
  return new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(price);
}
