"use client";

import { HelpCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { cn } from "~/lib/utils";
import type { OnlineBookingSlotMode } from "~/lib/scheduling/slotRanking";

const TIMES = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
  "13:00",
] as const;

type OnlineCell = "shown" | "recommended" | "available" | "hidden" | "blocked";

const EXAMPLES: Record<
  OnlineBookingSlotMode,
  {
    title: string;
    description: string;
    result: OnlineCell[];
    explanation: string;
  }
> = {
  ALL: {
    title: "Svi dostupni termini",
    description: "Kupac odmah vidi svaki početak u koji cijela usluga stane.",
    result: [
      "shown",
      "shown",
      "blocked",
      "blocked",
      "shown",
      "shown",
      "shown",
      "blocked",
      "shown",
    ],
    explanation:
      "Najveći izbor za kupca, ali rezervacije mogu nastati bilo gdje u slobodnom dijelu dana i ostaviti manje iskoristive praznine.",
  },
  REDUCE_GAPS: {
    title: "Prvo preporuči bolje termine",
    description:
      "Kupac prvo vidi početke koji se bolje naslanjaju na postojeće obveze.",
    result: [
      "available",
      "recommended",
      "blocked",
      "blocked",
      "recommended",
      "available",
      "recommended",
      "blocked",
      "recommended",
    ],
    explanation:
      "Preporučena vremena prikazuju se prva. Kupac i dalje može odabrati „Prikaži sva vremena” i rezervirati bilo koji drugi valjani početak.",
  },
  ELIMINATE_GAPS: {
    title: "Samo termini uz postojeće obveze",
    description:
      "Kupcu se prikazuju samo početci neposredno prije ili poslije blokiranog vremena.",
    result: [
      "hidden",
      "shown",
      "blocked",
      "blocked",
      "shown",
      "hidden",
      "shown",
      "blocked",
      "shown",
    ],
    explanation:
      "Slobodni početci koji se ne naslanjaju na termin, pauzu ili odsutnost ostaju skriveni. Ako u cijeloj smjeni još nema nijedne takve obveze, prikazuju se svi valjani početci.",
  },
};

const SCHEDULE = [
  "free",
  "free",
  "appointment",
  "appointment",
  "free",
  "free",
  "free",
  "break",
  "free",
] as const;

const RESULT_LABELS: Record<OnlineCell, string> = {
  shown: "Prikaži",
  recommended: "Preporuči",
  available: "Dostupno",
  hidden: "Sakrij",
  blocked: "—",
};

function ResultCell({ value }: { value: OnlineCell }) {
  return (
    <div
      className={cn(
        "flex h-12 items-center justify-center rounded-lg border px-1 text-center text-[10px] font-semibold sm:text-xs",
        value === "shown" &&
          "border-emerald-300 bg-emerald-50 text-emerald-800",
        value === "recommended" &&
          "border-primary/40 bg-primary/10 text-primary",
        value === "available" && "border-border bg-background text-foreground",
        value === "hidden" &&
          "border-border bg-muted text-muted-foreground line-through",
        value === "blocked" &&
          "border-transparent bg-muted/40 text-muted-foreground",
      )}
    >
      {RESULT_LABELS[value]}
    </div>
  );
}

function ScheduleCell({ value }: { value: (typeof SCHEDULE)[number] }) {
  return (
    <div
      className={cn(
        "flex h-14 items-center justify-center rounded-lg border px-1 text-center text-[10px] font-medium sm:text-xs",
        value === "free" && "border-border bg-background text-muted-foreground",
        value === "appointment" &&
          "border-foreground bg-foreground text-background",
        value === "break" && "border-amber-300 bg-amber-50 text-amber-900",
      )}
    >
      {value === "free" ? "Slobodno" : value === "break" ? "Pauza" : "Termin"}
    </div>
  );
}

function LegendItem({
  className,
  label,
}: {
  className: string;
  label: string;
}) {
  return (
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className={cn("h-3 w-3 rounded-sm border", className)} />
      {label}
    </span>
  );
}

export function SchedulingOptimizationExample({
  mode,
}: {
  mode: OnlineBookingSlotMode;
}) {
  const example = EXAMPLES[mode];

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-2 top-2 h-8 w-8 rounded-full text-muted-foreground"
          aria-label={`Kako radi opcija ${example.title}?`}
          onClick={(event) => event.stopPropagation()}
        >
          <HelpCircle className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden max-w-5xl">
        <DialogHeader>
          <DialogTitle>{example.title}</DialogTitle>
          <DialogDescription>{example.description}</DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border bg-muted/20 p-4 sm:p-5">
          <p className="mb-4 text-xs text-muted-foreground">
            Primjer: usluga traje 30 minuta, a mogući početci su svakih 30
            minuta.
          </p>
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[720px] space-y-2">
              <div className="grid grid-cols-[90px_repeat(9,minmax(58px,1fr))] gap-1.5">
                <span />
                {TIMES.map((time) => (
                  <span
                    key={time}
                    className="text-center text-[11px] font-medium text-muted-foreground"
                  >
                    {time}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-[90px_repeat(9,minmax(58px,1fr))] items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Raspored
                </span>
                {SCHEDULE.map((value, index) => (
                  <ScheduleCell
                    key={`${TIMES[index]}-${value}`}
                    value={value}
                  />
                ))}
              </div>
              <div className="grid grid-cols-[90px_repeat(9,minmax(58px,1fr))] items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Online
                </span>
                {example.result.map((value, index) => (
                  <ResultCell key={`${TIMES[index]}-${value}`} value={value} />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t pt-4">
            {mode === "REDUCE_GAPS" && (
              <LegendItem
                className="border-primary/40 bg-primary/10"
                label="prikazano prvo"
              />
            )}
            <LegendItem
              className="border-emerald-300 bg-emerald-50"
              label="prikazano kupcu"
            />
            {mode !== "ALL" && (
              <LegendItem
                className="border-border bg-muted"
                label={
                  mode === "REDUCE_GAPS"
                    ? "dostupno u svim vremenima"
                    : "skriveno"
                }
              />
            )}
            <LegendItem
              className="border-foreground bg-foreground"
              label="postojeći termin"
            />
            <LegendItem
              className="border-amber-300 bg-amber-50"
              label="pauza ili odsutnost"
            />
          </div>
        </div>

        <div className="rounded-lg bg-muted px-4 py-3 text-sm leading-6 text-muted-foreground">
          <span className="font-medium text-foreground">Što to znači: </span>
          {example.explanation}
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          Stvarni rezultati ovise o trajanju odabrane usluge ili cijelog lanca
          usluga, raspoloživim djelatnicima, radnom vremenu i drugim blokadama.
        </p>
      </DialogContent>
    </Dialog>
  );
}
