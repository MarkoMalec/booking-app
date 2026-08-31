"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { ArrowUpRight, CalendarClock, Check, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { SetupStepId } from "~/lib/setup-wizard/steps";
import { cn } from "~/lib/utils";
import {
  normalizeWeek,
  weekHasError,
  type DayHours,
} from "~/lib/setup-wizard/week";
import { WeeklyHours } from "../WeeklyHours";
import { EmptyHint, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardStepProps, WizardWorker } from "../types";

/**
 * When each person works.
 *
 * The last thing standing between a new business and a bookable calendar, and
 * the one owners most often assume the location's opening hours already
 * covered — hence the "take the location's hours" button, which is the answer
 * for a single-person salon and the starting point for everyone else.
 */
export function ShiftsStep({
  data,
  done,
  onSaved,
  adminBase,
  onGoTo,
}: WizardStepProps & { onGoTo: (id: SetupStepId) => void }) {
  if (!data.workers.length) {
    return (
      <div className="space-y-4">
        <EmptyHint>
          Smjene se postavljaju po osobi, pa prvo dodajte barem jednog
          djelatnika.
        </EmptyHint>
        <Button type="button" onClick={() => onGoTo("djelatnici")}>
          Natrag na djelatnike
        </Button>
      </div>
    );
  }

  const without = data.workers.filter((worker) => worker.shiftCount === 0);

  return (
    <div className="space-y-6">
      <StepStateBanner
        done={done}
        doneLabel="Svaki djelatnik ima postavljene smjene."
        openLabel={`${without.length} ${without.length === 1 ? "djelatnik nema" : "djelatnika nema"} nijednu smjenu, pa se kod njih ne može rezervirati termin.`}
      />

      <div className="space-y-4">
        {data.workers.map((worker) => (
          <WorkerShiftCard
            key={worker.id}
            worker={worker}
            locationHours={data.openingHours}
            adminBase={adminBase}
            onSaved={onSaved}
          />
        ))}
      </div>

      <StepHint>
        Pauze, godišnji odmori i pojedinačne izmjene rasporeda ne diraju se
        ovdje — za njih postoji planer smjena i profil djelatnika.
      </StepHint>
    </div>
  );
}

function WorkerShiftCard({
  worker,
  locationHours,
  adminBase,
  onSaved,
}: {
  worker: WizardWorker;
  locationHours: DayHours[];
  adminBase: string;
  onSaved: () => void;
}) {
  const [week, setWeek] = useState<DayHours[]>(() =>
    normalizeWeek(worker.week),
  );
  const [saving, setSaving] = useState(false);
  const error = weekHasError(week);
  const openDays = week.filter((day) => !day.isClosed).length;

  const copyLocation = () =>
    setWeek(
      normalizeWeek(locationHours).map((day) => ({
        dayOfWeek: day.dayOfWeek,
        opensAt: day.opensAt,
        closesAt: day.closesAt,
        isClosed: day.isClosed,
      })),
    );

  const save = async () => {
    if (error) {
      toast.error(error);
      return;
    }
    setSaving(true);
    try {
      // The schedule endpoint replaces everything at this location, so the
      // worker's existing breaks and absences are read back and returned
      // untouched. Breaks that hang off a shift are left out on purpose: their
      // shift is about to be recreated and the database cascades them away.
      const currentResponse = await fetch(
        `/api/admin/scheduling/workers/${worker.id}`,
      );
      if (!currentResponse.ok) {
        const body = (await currentResponse.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? "Dohvaćanje rasporeda nije uspjelo.");
      }
      const current = (await currentResponse.json()) as {
        breaks?: {
          dayOfWeek: number;
          startsAt: string;
          endsAt: string;
          label: string | null;
          workerShiftId: number | null;
        }[];
        scheduleExceptions?: {
          type: string;
          startsAt: string;
          endsAt: string;
          reason: string | null;
        }[];
      };

      const response = await fetch(
        `/api/admin/scheduling/workers/${worker.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shifts: week
              .filter((day) => !day.isClosed)
              .map((day) => ({
                dayOfWeek: day.dayOfWeek,
                startsAt: day.opensAt,
                endsAt: day.closesAt,
              })),
            breaks: (current.breaks ?? [])
              .filter((entry) => entry.workerShiftId === null)
              .map((entry) => ({
                dayOfWeek: entry.dayOfWeek,
                startsAt: entry.startsAt,
                endsAt: entry.endsAt,
                ...(entry.label ? { label: entry.label } : {}),
              })),
            exceptions: (current.scheduleExceptions ?? []).map((entry) => ({
              type: entry.type,
              startsAt: entry.startsAt,
              endsAt: entry.endsAt,
              ...(entry.reason ? { reason: entry.reason } : {}),
            })),
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(`Smjene za ${worker.name} su spremljene.`);
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (worker.hasAdvancedSchedule) {
    return (
      <section className="overflow-hidden rounded-xl border">
        <CardHeader worker={worker} />
        <div className="space-y-3 px-4 py-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {worker.name} već ima složeniji raspored (npr. smjene koje se
            ponavljaju svaki drugi tjedan ili vrijede samo u određenom
            razdoblju). Da ništa ne bismo pokvarili, taj raspored uređujete u
            planeru smjena.
          </p>
          <Button asChild variant="outline">
            <Link href={`${adminBase}/smjene`} target="_blank" rel="noreferrer">
              <CalendarClock className="size-4" />
              Otvori planer smjena
              <ArrowUpRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border",
        worker.shiftCount === 0 && "border-amber-500/40",
      )}
    >
      <CardHeader worker={worker}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={copyLocation}
          disabled={saving}
        >
          Preuzmi radno vrijeme lokacije
        </Button>
      </CardHeader>

      <div className="space-y-4 px-4 py-4">
        <WeeklyHours
          week={week}
          onChange={setWeek}
          openLabel="Radi"
          closedLabel="Ne radi"
          disabled={saving}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={save} disabled={saving}>
            {saving && <LoaderCircle className="size-4 animate-spin" />}
            Spremi smjene
          </Button>
          {error ? (
            <span className="text-sm text-destructive">{error}</span>
          ) : worker.shiftCount > 0 ? (
            <span className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
              <Check className="size-4" strokeWidth={3} />
              Radi {openDays} {openDays === 1 ? "dan" : "dana"} u tjednu
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">
              Još nije spremljeno.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function CardHeader({
  worker,
  children,
}: {
  worker: WizardWorker;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
      <h3 className="font-semibold">
        {worker.name}
        {worker.isSelf && (
          <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            vi
          </span>
        )}
      </h3>
      {children}
    </header>
  );
}
