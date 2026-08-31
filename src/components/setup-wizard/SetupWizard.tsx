"use client";

import Image from "next/image";
import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDashed,
  LoaderCircle,
  PartyPopper,
  SkipForward,
  X,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { plural } from "~/lib/dashboard/labels";
import {
  isSkippable,
  isTaskStep,
  SETUP_STEPS,
  SETUP_TASK_STEPS,
  type SetupStep,
  type SetupStepId,
} from "~/lib/setup-wizard/steps";
import type { SetupWizardAction } from "~/lib/setup-wizard/state";
import { cn } from "~/lib/utils";
import type { SetupWizardProps } from "./types";
import { WhereToFindLater } from "./wizard-ui";
import { ContactStep } from "./steps/ContactStep";
import { HoursStep } from "./steps/HoursStep";
import { IdentityStep } from "./steps/IdentityStep";
import { PublishStep } from "./steps/PublishStep";
import { ServicesStep } from "./steps/ServicesStep";
import { ShiftsStep } from "./steps/ShiftsStep";
import { TeamStep } from "./steps/TeamStep";
import { WelcomeStep } from "./steps/WelcomeStep";
import { WorkerServicesStep } from "./steps/WorkerServicesStep";

/**
 * "Vodič za postavljanje".
 *
 * Two rules shape everything here. First, the guide is never a gate: nothing
 * is blocked, every step can be left, and closing it is one click away, because
 * an owner who feels trapped will not trust the next thing the app asks of
 * them. Second, it never claims work is done that is not — a step is ticked
 * because the data says so, never because the owner walked past it.
 */
export function SetupWizard({
  data,
  steps,
  state,
  adminBase,
  active,
}: SetupWizardProps) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const statusById = useMemo(
    () => new Map(steps.map((entry) => [entry.id, entry])),
    [steps],
  );
  const resolved = useCallback(
    (id: SetupStepId) => {
      const entry = statusById.get(id);
      return Boolean(entry?.done) || Boolean(entry?.skipped);
    },
    [statusById],
  );

  /**
   * Resume where the owner stopped. With nothing to resume, a first-timer gets
   * the welcome — that screen is the whole reason the guide exists — while
   * somebody who set part of this up from the settings pages is dropped
   * straight on the first thing still waiting for them.
   */
  const [currentId, setCurrentId] = useState<SetupStepId>(() => {
    if (state.lastStepId) return state.lastStepId;
    const anyProgress = SETUP_TASK_STEPS.some((step) => resolved(step.id));
    if (!anyProgress) return "dobrodoslica";
    return SETUP_TASK_STEPS.find((step) => !resolved(step.id))?.id ?? "objava";
  });
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  const index = SETUP_STEPS.findIndex((step) => step.id === currentId);
  const step = SETUP_STEPS[index] ?? SETUP_STEPS[0]!;
  const status = statusById.get(step.id);
  const done = Boolean(status?.done);
  const skipped = Boolean(status?.skipped);

  const doneTasks = SETUP_TASK_STEPS.filter(
    (entry) => statusById.get(entry.id)?.done,
  ).length;
  const resolvedTasks = SETUP_TASK_STEPS.filter((entry) =>
    resolved(entry.id),
  ).length;
  const requiredOpen = SETUP_STEPS.filter(
    (entry) => entry.kind === "REQUIRED" && !resolved(entry.id),
  ).length;
  const percent = Math.round((resolvedTasks / SETUP_TASK_STEPS.length) * 100);

  const patch = useCallback(
    async (action: SetupWizardAction, { silent = false } = {}) => {
      const response = await fetch("/api/admin/setup-wizard", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!silent) toast.error(body.error ?? "Radnja nije uspjela.");
        return false;
      }
      return true;
    },
    [],
  );

  /** Moving between steps scrolls the panel back to its heading. */
  const goTo = useCallback(
    (id: SetupStepId) => {
      setCurrentId(id);
      panelRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      // Best effort: losing the resume marker is not worth an error toast.
      void patch({ action: "progress", stepId: id }, { silent: true });
    },
    [patch],
  );

  const goBy = (offset: number) => {
    const target = SETUP_STEPS[index + offset];
    if (target) goTo(target.id);
  };

  const skip = async () => {
    setBusy(true);
    const ok = await patch({ action: "skip", stepId: step.id });
    setBusy(false);
    if (!ok) return;
    router.refresh();
    goBy(1);
  };

  const unskip = async () => {
    setBusy(true);
    const ok = await patch({ action: "unskip", stepId: step.id });
    setBusy(false);
    if (ok) router.refresh();
  };

  const leave = async (action: "dismiss" | "complete") => {
    setBusy(true);
    const ok = await patch({ action });
    setBusy(false);
    if (!ok) return;
    setClosing(false);
    toast.success(
      action === "complete"
        ? "Vodič je završen. Sretno s prvim rezervacijama!"
        : "Vodič je zatvoren. Vratite ga u Postavke → Vodič za postavljanje.",
    );
    router.push(adminBase);
    router.refresh();
  };

  const stepProps = {
    data,
    done,
    onSaved: () => router.refresh(),
    adminBase,
  };

  const reopen = async () => {
    setBusy(true);
    const ok = await patch({ action: "reopen" });
    setBusy(false);
    if (!ok) return;
    toast.success("Vodič je ponovno u izborniku.");
    router.refresh();
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl pb-16">
      {!active && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Ovaj vodič trenutačno nije u izborniku. Možete ga i dalje koristiti
            odavde, a ako želite da vam opet stoji na vrhu izbornika, vratite ga
            jednim klikom.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={reopen}
            disabled={busy}
            className="shrink-0"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Vrati vodič u izbornik
          </Button>
        </div>
      )}

      <WizardHeader
        businessName={data.businessName}
        locationName={data.location.name}
        percent={percent}
        doneTasks={doneTasks}
        totalTasks={SETUP_TASK_STEPS.length}
        requiredOpen={requiredOpen}
        onClose={active ? () => setClosing(true) : null}
      />

      <div className="mt-6 grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <StepRail
          currentId={step.id}
          statusById={statusById}
          onSelect={goTo}
          percent={percent}
        />

        <div
          ref={panelRef}
          className="min-w-0 scroll-mt-24 rounded-2xl border bg-card shadow-sm"
        >
          <div className="border-b px-5 py-6 sm:px-8 sm:py-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-primary">
                Korak {index + 1} od {SETUP_STEPS.length}
              </span>
              <StepKindBadge step={step} done={done} skipped={skipped} />
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {step.title}
            </h2>
            <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">
              {step.subtitle}
            </p>
            {step.helper && !done && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground/90">
                {step.helper}
              </p>
            )}
          </div>

          <div className="space-y-6 px-5 py-6 sm:px-8 sm:py-8">
            {step.id === "dobrodoslica" && (
              <WelcomeStep
                {...stepProps}
                statusById={statusById}
                onStart={() => {
                  const open = SETUP_TASK_STEPS.find(
                    (entry) => !resolved(entry.id),
                  );
                  goTo(open?.id ?? "objava");
                }}
              />
            )}
            {step.id === "radno-vrijeme" && <HoursStep {...stepProps} />}
            {step.id === "usluge" && <ServicesStep {...stepProps} />}
            {step.id === "djelatnici" && <TeamStep {...stepProps} />}
            {step.id === "usluge-djelatnika" && (
              <WorkerServicesStep {...stepProps} onGoTo={goTo} />
            )}
            {step.id === "smjene" && (
              <ShiftsStep {...stepProps} onGoTo={goTo} />
            )}
            {step.id === "kontakt" && <ContactStep {...stepProps} />}
            {step.id === "izgled" && <IdentityStep {...stepProps} />}
            {step.id === "objava" && (
              <PublishStep
                {...stepProps}
                statusById={statusById}
                requiredOpen={requiredOpen}
                onGoTo={goTo}
              />
            )}

            {step.kind !== "INTRO" && (
              <WhereToFindLater
                label={step.where.label}
                href={`${adminBase}${step.where.path ? `/${step.where.path}` : ""}`}
              />
            )}

            {skipped && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                <span className="text-amber-900 dark:text-amber-100">
                  Ovaj ste korak preskočili.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={unskip}
                  disabled={busy}
                >
                  Vrati u popis
                </Button>
              </div>
            )}
          </div>

          <StepFooter
            step={step}
            done={done}
            busy={busy}
            isFirst={index === 0}
            isLast={index === SETUP_STEPS.length - 1}
            skipped={skipped}
            onBack={() => goBy(-1)}
            onNext={() => goBy(1)}
            onSkip={skip}
            onFinish={() => void leave("complete")}
          />
        </div>
      </div>

      <CloseDialog
        open={closing}
        busy={busy}
        onOpenChange={setClosing}
        onConfirm={() => void leave("dismiss")}
      />
    </div>
  );
}

function WizardHeader({
  businessName,
  locationName,
  percent,
  doneTasks,
  totalTasks,
  requiredOpen,
  onClose,
}: {
  businessName: string;
  locationName: string;
  percent: number;
  doneTasks: number;
  totalTasks: number;
  requiredOpen: number;
  /** Null when the guide is already out of the menu: there is nothing to close. */
  onClose: (() => void) | null;
}) {
  return (
    <header className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/95 via-primary to-primary/85 px-5 py-6 text-primary-foreground shadow-sm sm:px-8 sm:py-7">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-16 size-64 rounded-full bg-[hsl(var(--sidebar-accent))]/20 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <Image
          src="/assets/sloth-poses/sloth-wizard.png"
          alt=""
          aria-hidden
          width={1254}
          height={1254}
          priority
          className="h-24 w-24 shrink-0 select-none object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.35)] sm:h-28 sm:w-28"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary-foreground/70">
            {businessName} · {locationName}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Vodič za postavljanje
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-primary-foreground/80">
            {requiredOpen === 0
              ? "Sve obavezno je riješeno. Možete završiti vodič kad god želite."
              : `Još ${requiredOpen} ${plural(requiredOpen, "obavezan korak", "obavezna koraka", "obaveznih koraka")} do prve online rezervacije.`}
          </p>

          <div className="mt-4 flex items-center gap-3">
            <div
              className="h-2.5 w-full max-w-sm overflow-hidden rounded-full bg-primary-foreground/20"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Napredak postavljanja"
            >
              <div
                className="h-full rounded-full bg-[hsl(var(--sidebar-accent))] transition-[width] duration-500"
                style={{ width: `${Math.max(percent, 3)}%` }}
              />
            </div>
            <span className="shrink-0 text-sm font-medium tabular-nums text-primary-foreground/90">
              {doneTasks}/{totalTasks}
            </span>
          </div>
        </div>

        {onClose && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="shrink-0 self-start text-primary-foreground/75 hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <X className="size-4" />
            Zatvori vodič
          </Button>
        )}
      </div>
    </header>
  );
}

function StepRail({
  currentId,
  statusById,
  onSelect,
  percent,
}: {
  currentId: SetupStepId;
  statusById: Map<SetupStepId, { done: boolean; skipped: boolean }>;
  onSelect: (id: SetupStepId) => void;
  percent: number;
}) {
  return (
    <nav
      aria-label="Koraci vodiča"
      className="min-w-0 max-w-full overflow-hidden rounded-2xl border bg-card p-2 shadow-sm lg:sticky lg:top-4 lg:overflow-visible"
    >
      {/* Horizontal on phones, vertical from lg up: the same list either way,
          so the reader never has to relearn where they are. */}
      <ol className="flex min-w-0 max-w-full gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {SETUP_STEPS.map((step, position) => {
          const entry = statusById.get(step.id);
          // The welcome and the closing screen are chrome, not work: ticking
          // them would inflate the rail into "7 of 9 done" on a brand-new
          // account that has set up nothing at all.
          const tracked = isTaskStep(step);
          const isDone = tracked && Boolean(entry?.done);
          const isSkipped = tracked && Boolean(entry?.skipped) && !isDone;
          const isCurrent = step.id === currentId;

          return (
            <li key={step.id} className="shrink-0 lg:shrink">
              <button
                type="button"
                onClick={() => onSelect(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-foreground/80 hover:bg-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
                    isDone
                      ? "bg-emerald-600 text-white"
                      : isSkipped
                        ? "bg-amber-500/25 text-amber-800 dark:text-amber-200"
                        : isCurrent
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                  )}
                >
                  {isDone ? (
                    <Check className="size-3.5" strokeWidth={3} />
                  ) : isSkipped ? (
                    <SkipForward className="size-3" strokeWidth={3} />
                  ) : (
                    position + 1
                  )}
                </span>
                <span className="whitespace-nowrap font-medium lg:whitespace-normal">
                  {step.navTitle}
                </span>
                {step.kind === "REQUIRED" && !isDone && (
                  <span
                    className={cn(
                      "ml-auto hidden text-[11px] font-medium uppercase tracking-wide lg:inline",
                      isCurrent
                        ? "text-primary-foreground/70"
                        : "text-muted-foreground/70",
                    )}
                  >
                    obavezno
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <p className="hidden px-3 pb-1 pt-3 text-xs text-muted-foreground lg:block">
        {percent}% riješeno
      </p>
    </nav>
  );
}

function StepKindBadge({
  step,
  done,
  skipped,
}: {
  step: SetupStep;
  done: boolean;
  skipped: boolean;
}) {
  if (!isTaskStep(step)) return null;
  if (done) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/15 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
        <Check className="size-3.5" strokeWidth={3} />
        Riješeno
      </span>
    );
  }
  if (skipped) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:text-amber-100">
        <SkipForward className="size-3.5" strokeWidth={3} />
        Preskočeno
      </span>
    );
  }
  if (step.kind === "REQUIRED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
        <CircleDashed className="size-3.5" />
        Obavezno
      </span>
    );
  }
  if (step.kind === "RECOMMENDED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
        Preporučeno
      </span>
    );
  }
  return null;
}

function StepFooter({
  step,
  done,
  busy,
  isFirst,
  isLast,
  skipped,
  onBack,
  onNext,
  onSkip,
  onFinish,
}: {
  step: SetupStep;
  done: boolean;
  busy: boolean;
  isFirst: boolean;
  isLast: boolean;
  skipped: boolean;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
  onFinish: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <Button
        type="button"
        variant="ghost"
        onClick={onBack}
        disabled={isFirst}
        className={cn("justify-start", isFirst && "invisible")}
      >
        <ArrowLeft className="size-4" />
        Natrag
      </Button>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        {isSkippable(step) && !done && !skipped && (
          <Button
            type="button"
            variant="ghost"
            onClick={onSkip}
            disabled={busy}
            className="text-muted-foreground"
          >
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <SkipForward className="size-4" />
            )}
            Preskoči za sada
          </Button>
        )}

        {isLast ? (
          <Button type="button" size="lg" onClick={onFinish} disabled={busy}>
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <PartyPopper className="size-4" />
            )}
            Završi vodič
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            variant={done || step.kind === "INTRO" ? "default" : "outline"}
            onClick={onNext}
          >
            {step.kind === "INTRO" ? "Krenimo" : "Dalje"}
            <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

function CloseDialog({
  open,
  busy,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Zatvoriti vodič?</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Vodič nestaje iz izbornika, a sve što ste dosad postavili ostaje
            spremljeno. Kad god ga poželite natrag, uključite ga u{" "}
            <span className="font-medium text-foreground">
              Postavke → Vodič za postavljanje
            </span>
            .
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Nastavi vodič
          </Button>
          <Button type="button" onClick={onConfirm} disabled={busy}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Zatvori vodič
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
