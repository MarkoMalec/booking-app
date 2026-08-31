"use client";

import Image from "next/image";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { SETUP_TASK_STEPS, type SetupStepId } from "~/lib/setup-wizard/steps";
import { cn } from "~/lib/utils";
import type { WizardStepProps } from "../types";

/**
 * The first thing a brand-new owner sees.
 *
 * It answers the three questions somebody who has never used software like
 * this actually has — what is this, how long will it take, what happens if I
 * get it wrong — before asking them for anything at all.
 */
export function WelcomeStep({
  data,
  statusById,
  onStart,
}: WizardStepProps & {
  statusById: Map<SetupStepId, { done: boolean; skipped: boolean }>;
  onStart: () => void;
}) {
  const doneCount = SETUP_TASK_STEPS.filter(
    (step) => statusById.get(step.id)?.done,
  ).length;
  const started = doneCount > 0;

  return (
    <div className="space-y-8">
      <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-4">
          <p className="text-lg leading-relaxed">
            Dobro došli, <strong>{data.businessName}</strong>. Vaše poslovanje i
            lokacija <strong>{data.location.name}</strong> već su spremni.
            Ostalo je još nekoliko stvari koje moramo znati da bismo mogli
            ponuditi termine vašim klijentima.
          </p>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock3 className="size-4 shrink-0" aria-hidden />
            Obično traje 5 do 10 minuta. Sve možete promijeniti i kasnije.
          </p>
        </div>
        <Image
          src="/assets/sloth-poses/sloth-wizard.png"
          alt=""
          aria-hidden
          width={1254}
          height={1254}
          className="mx-auto hidden h-44 w-44 select-none object-contain sm:block"
        />
      </div>

      <div>
        <h3 className="text-base font-semibold">Ovo ćemo proći zajedno</h3>
        <ol className="mt-3 space-y-2">
          {SETUP_TASK_STEPS.map((step, position) => {
            const entry = statusById.get(step.id);
            const isDone = Boolean(entry?.done);
            return (
              <li
                key={step.id}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-4 py-3",
                  isDone
                    ? "border-emerald-600/25 bg-emerald-500/[0.07]"
                    : "bg-background/60",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold",
                    isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {isDone ? (
                    <Check className="size-4" strokeWidth={3} />
                  ) : (
                    position + 1
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{step.navTitle}</span>
                  <span className="ml-2 text-sm text-muted-foreground">
                    {step.kind === "REQUIRED" ? "obavezno" : "preporučeno"}
                  </span>
                </span>
                {isDone && (
                  <span className="shrink-0 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                    Riješeno
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border bg-muted/30 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Ne morate sve odjednom. Svaki korak sprema se čim ga potvrdite, a
          vodič pamti gdje ste stali.
        </p>
        <Button
          type="button"
          size="lg"
          onClick={onStart}
          className="shrink-0 self-start sm:self-auto"
        >
          {started ? "Nastavi postavljanje" : "Krenimo"}
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
