"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Check, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { cn } from "~/lib/utils";
import type { SetupStepId } from "~/lib/setup-wizard/steps";
import { EmptyHint, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardStepProps, WizardWorker } from "../types";

/**
 * Which services each person performs.
 *
 * Easy to miss and impossible to work without: a worker with no services is
 * invisible to the booking form, and nothing on the calendar hints at why. One
 * card per person, one row per service, saved per person so a five-person team
 * is five small confirmations rather than one large risky one.
 */
export function WorkerServicesStep({
  data,
  done,
  onSaved,
  onGoTo,
}: WizardStepProps & { onGoTo: (id: SetupStepId) => void }) {
  if (!data.services.length || !data.workers.length) {
    return (
      <MissingPrerequisites
        needsServices={!data.services.length}
        needsWorkers={!data.workers.length}
        onGoTo={onGoTo}
      />
    );
  }

  const without = data.workers.filter((worker) => !worker.services.length);

  return (
    <div className="space-y-6">
      <StepStateBanner
        done={done}
        doneLabel="Svaki djelatnik ima barem jednu uslugu."
        openLabel={`${listNames(without)} još nema označenu nijednu uslugu i zato se ne može rezervirati.`}
      />

      <div className="space-y-4">
        {data.workers.map((worker) => (
          <WorkerCard
            key={worker.id}
            worker={worker}
            services={data.services}
            onSaved={onSaved}
          />
        ))}
      </div>

      <StepHint>
        Kasnije možete za svakog djelatnika zadati i vlastito trajanje ili
        cijenu pojedine usluge — to se radi na profilu djelatnika.
      </StepHint>
    </div>
  );
}

function WorkerCard({
  worker,
  services,
  onSaved,
}: {
  worker: WizardWorker;
  services: WizardStepProps["data"]["services"];
  onSaved: () => void;
}) {
  const initial = new Set(worker.services.map((entry) => entry.serviceId));
  const [selected, setSelected] = useState<Set<number>>(initial);
  const [saving, setSaving] = useState(false);

  const dirty =
    selected.size !== initial.size ||
    [...selected].some((id) => !initial.has(id));

  const toggle = (serviceId: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(serviceId)) next.delete(serviceId);
      else next.add(serviceId);
      return next;
    });

  const setAll = (enabled: boolean) =>
    setSelected(
      enabled ? new Set(services.map((service) => service.id)) : new Set(),
    );

  const save = async () => {
    setSaving(true);
    try {
      const overrides = new Map(
        worker.services.map((entry) => [entry.serviceId, entry]),
      );
      const response = await fetch(`/api/admin/workers/${worker.id}/services`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          services: services.map((service) => {
            const enabled = selected.has(service.id);
            const override = overrides.get(service.id);
            return {
              serviceId: service.id,
              enabled,
              customDuration: enabled
                ? (override?.customDuration ?? null)
                : null,
              customPrice: enabled ? (override?.customPrice ?? null) : null,
            };
          }),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(`Usluge za ${worker.name} su spremljene.`);
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const allSelected = selected.size === services.length;

  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border",
        selected.size === 0 && "border-amber-500/40",
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
        <h3 className="font-semibold">
          {worker.name}
          {worker.isSelf && (
            <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              vi
            </span>
          )}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={() => setAll(!allSelected)}
        >
          {allSelected ? "Odznači sve" : "Označi sve"}
        </Button>
      </header>

      <ul className="divide-y">
        {services.map((service) => {
          const inputId = `worker-${worker.id}-service-${service.id}`;
          return (
            <li key={service.id}>
              <label
                htmlFor={inputId}
                className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
              >
                <Checkbox
                  id={inputId}
                  checked={selected.has(service.id)}
                  disabled={saving}
                  onCheckedChange={() => toggle(service.id)}
                  className="size-5"
                />
                <span className="min-w-0 flex-1 font-medium">
                  {service.name}
                </span>
                <span className="shrink-0 text-sm text-muted-foreground">
                  {service.duration} min
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <footer className="flex flex-wrap items-center gap-3 border-t px-4 py-3">
        <Button type="button" onClick={save} disabled={saving || !dirty}>
          {saving && <LoaderCircle className="size-4 animate-spin" />}
          Spremi za {worker.name.split(" ")[0]}
        </Button>
        {!dirty && selected.size > 0 && (
          <span className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
            <Check className="size-4" strokeWidth={3} />
            Spremljeno
          </span>
        )}
        {selected.size === 0 && (
          <span className="text-sm text-amber-700 dark:text-amber-300">
            Bez ijedne usluge ova osoba se ne može rezervirati.
          </span>
        )}
      </footer>
    </section>
  );
}

function MissingPrerequisites({
  needsServices,
  needsWorkers,
  onGoTo,
}: {
  needsServices: boolean;
  needsWorkers: boolean;
  onGoTo: (id: SetupStepId) => void;
}) {
  return (
    <div className="space-y-4">
      <EmptyHint>
        Za ovaj korak prvo trebamo
        {needsServices && needsWorkers
          ? " barem jednu uslugu i barem jednog djelatnika"
          : needsServices
            ? " barem jednu uslugu"
            : " barem jednog djelatnika"}
        .
      </EmptyHint>
      <div className="flex flex-wrap gap-2">
        {needsServices && (
          <Button type="button" onClick={() => onGoTo("usluge")}>
            Natrag na usluge
          </Button>
        )}
        {needsWorkers && (
          <Button
            type="button"
            variant={needsServices ? "outline" : "default"}
            onClick={() => onGoTo("djelatnici")}
          >
            Natrag na djelatnike
          </Button>
        )}
      </div>
    </div>
  );
}

function listNames(workers: WizardWorker[]): string {
  if (!workers.length) return "Nitko";
  if (workers.length === 1) return workers[0]!.name;
  const names = workers.map((worker) => worker.name);
  const last = names.pop();
  return `${names.join(", ")} i ${last}`;
}
