"use client";

import { useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import {
  Eye,
  EyeOff,
  LoaderCircle,
  UserCheck,
  UserPlus2,
  X,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { EmptyHint, SaveButton, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardStepProps } from "../types";

type Draft = { name: string; email: string; password: string };

const EMPTY_DRAFT: Draft = { name: "", email: "", password: "" };

/**
 * The team.
 *
 * Two very different actions live here and are kept visually apart, because
 * confusing them is the single most common way this step goes wrong: adding
 * *yourself* reuses the account you are signed in with, while adding someone
 * else opens a new account with its own password. The owner working alone —
 * most of the people this guide is for — only ever needs the first one.
 */
export function TeamStep({ data, done, onSaved }: WizardStepProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingSelf, setAddingSelf] = useState(false);

  const addSelf = async () => {
    setAddingSelf(true);
    try {
      const response = await fetch("/api/admin/workers/self", {
        method: "POST",
      });
      const body = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok)
        throw new Error(body.error ?? "Dodavanje nije uspjelo.");
      toast.success(body.message ?? "Dodani ste kao djelatnik.");
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Dodavanje nije uspjelo.",
      );
    } finally {
      setAddingSelf(false);
    }
  };

  const createWorker = async () => {
    const name = draft.name.trim();
    const email = draft.email.trim();
    if (name.length < 2) {
      toast.error("Upišite ime djelatnika.");
      return;
    }
    if (!email.includes("@")) {
      toast.error("Upišite ispravnu e-mail adresu.");
      return;
    }
    if (draft.password.length < 8) {
      toast.error("Lozinka mora imati barem 8 znakova.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/worker/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password: draft.password }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Dodavanje nije uspjelo.");
      toast.success(`${name} je dodan/a u tim.`);
      setDraft(EMPTY_DRAFT);
      setFormOpen(false);
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Dodavanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StepStateBanner
        done={done}
        doneLabel={`${data.workers.length} ${data.workers.length === 1 ? "osoba radi" : "osobe rade"} na lokaciji ${data.location.name}.`}
        openLabel={`Na lokaciji ${data.location.name} još nema nijednog djelatnika.`}
      />

      {data.workers.length > 0 ? (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {data.workers.map((worker) => (
            <li key={worker.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar name={worker.name} image={worker.image} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {worker.name}
                  {worker.isSelf && (
                    <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      vi
                    </span>
                  )}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {worker.email}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyHint>Popis djelatnika je prazan.</EmptyHint>
      )}

      {data.canAddSelf && (
        <div className="flex flex-col gap-4 rounded-xl border border-primary/25 bg-primary/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold">Radite sami?</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Dodajte sebe jednim klikom — koristi se račun s kojim ste
              prijavljeni, bez nove lozinke.
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={addSelf}
            disabled={addingSelf}
            className="shrink-0"
          >
            {addingSelf ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <UserCheck className="size-4" />
            )}
            Dodaj sebe
          </Button>
        </div>
      )}

      {formOpen ? (
        <div className="space-y-5 rounded-xl border bg-muted/20 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">Novi djelatnik</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Otvara se novi račun. S ovom e-mail adresom i lozinkom djelatnik
                se prijavljuje i vidi svoje termine.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              <X className="size-4" />
              Odustani
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="wizard-worker-name">Ime i prezime</Label>
              <Input
                id="wizard-worker-name"
                value={draft.name}
                autoComplete="off"
                placeholder="npr. Ana Horvat"
                className="h-11 text-base"
                disabled={saving}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wizard-worker-email">E-mail adresa</Label>
              <Input
                id="wizard-worker-email"
                type="email"
                value={draft.email}
                autoComplete="off"
                placeholder="ana@primjer.hr"
                className="h-11 text-base"
                disabled={saving}
                onChange={(event) =>
                  setDraft({ ...draft, email: event.target.value })
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="wizard-worker-password">Početna lozinka</Label>
            <div className="relative w-full sm:max-w-sm">
              <Input
                id="wizard-worker-password"
                type={revealed ? "text" : "password"}
                value={draft.password}
                autoComplete="new-password"
                className="h-11 pr-12 text-base"
                disabled={saving}
                onChange={(event) =>
                  setDraft({ ...draft, password: event.target.value })
                }
              />
              <button
                type="button"
                onClick={() => setRevealed((value) => !value)}
                aria-label={revealed ? "Sakrij lozinku" : "Prikaži lozinku"}
                className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {revealed ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Najmanje 8 znakova. Djelatnik je kasnije može promijeniti.
            </p>
          </div>

          <SaveButton saving={saving} onClick={createWorker}>
            Dodaj djelatnika
          </SaveButton>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => setFormOpen(true)}
        >
          <UserPlus2 className="size-4" />
          Dodaj drugu osobu u tim
        </Button>
      )}

      <StepHint>
        Svaki djelatnik dobiva vlastitu prijavu i vidi samo ono što mu dopustite
        u „Uloge i ovlasti”.
      </StepHint>
    </div>
  );
}

function Avatar({ name, image }: { name: string; image: string | null }) {
  if (image) {
    return (
      <Image
        src={image}
        alt=""
        aria-hidden
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
