"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowUpRight,
  Check,
  Clipboard,
  ExternalLink,
  LoaderCircle,
  SkipForward,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { SETUP_TASK_STEPS, type SetupStepId } from "~/lib/setup-wizard/steps";
import { cn } from "~/lib/utils";
import { StepHint } from "../wizard-ui";
import type { WizardStepProps } from "../types";

/**
 * The payoff.
 *
 * Nothing here is a form. It hands over the one thing the owner came for — a
 * link clients can book through — and, honestly, shows anything still standing
 * between them and that link working.
 */
export function PublishStep({
  data,
  onSaved,
  adminBase,
  statusById,
  requiredOpen,
  onGoTo,
}: WizardStepProps & {
  statusById: Map<SetupStepId, { done: boolean; skipped: boolean }>;
  requiredOpen: number;
  onGoTo: (id: SetupStepId) => void;
}) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  const bookingUrl = `${origin}${data.bookingPath}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      toast.success("Poveznica je kopirana.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Kopiranje nije uspjelo. Označite poveznicu i kopirajte ju.");
    }
  };

  const enablePublicBooking = async () => {
    setEnabling(true);
    try {
      const response = await fetch(`/api/admin/locations/${data.location.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data.locationBase,
          publicBookingEnabled: true,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Uključivanje nije uspjelo.");
      toast.success("Online rezervacije su uključene.");
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Uključivanje nije uspjelo.",
      );
    } finally {
      setEnabling(false);
    }
  };

  return (
    <div className="space-y-7">
      <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
        <Image
          src="/assets/sloth-poses/sloth-wizard.png"
          alt=""
          aria-hidden
          width={1254}
          height={1254}
          className="mx-auto hidden h-36 w-36 select-none object-contain sm:block"
        />
        <p className="text-lg leading-relaxed">
          {requiredOpen === 0
            ? "Sve je na mjestu. Podijelite poveznicu ispod i klijenti mogu rezervirati sami — i kad ste zauzeti, i kad spavate."
            : "Još nekoliko koraka i poveznica ispod počinje primati rezervacije. Označeni su niže."}
        </p>
      </div>

      {!data.location.publicBookingEnabled && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-amber-900 dark:text-amber-100">
            Online rezervacije su trenutačno isključene za lokaciju{" "}
            <strong>{data.location.name}</strong>, pa poveznica nikome ne radi.
          </p>
          <Button
            type="button"
            onClick={enablePublicBooking}
            disabled={enabling}
            className="shrink-0"
          >
            {enabling && <LoaderCircle className="size-4 animate-spin" />}
            Uključi online rezervacije
          </Button>
        </div>
      )}

      <div className="space-y-3 rounded-2xl border bg-muted/20 p-5">
        <h3 className="text-base font-semibold">
          Vaša poveznica za rezervacije
        </h3>
        <div className="flex flex-col gap-2 sm:flex-row">
          <code className="min-w-0 flex-1 truncate rounded-lg border bg-background px-3 py-3 text-sm">
            {origin ? bookingUrl : data.bookingPath}
          </code>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={copy}
              disabled={!origin}
              className="flex-1 sm:flex-none"
            >
              {copied ? (
                <Check className="size-4" strokeWidth={3} />
              ) : (
                <Clipboard className="size-4" />
              )}
              {copied ? "Kopirano" : "Kopiraj"}
            </Button>
            <Button asChild variant="outline" className="flex-1 sm:flex-none">
              <Link href={data.bookingPath} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />
                Otvori
              </Link>
            </Button>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Zalijepite ju na Instagram, Facebook ili svoju web-stranicu. Za gumb
          ugrađen izravno u stranicu postoji gotov kod u „Instalacija booking
          widgeta”.
        </p>
      </div>

      <section className="space-y-3">
        <h3 className="text-base font-semibold">Stanje postavljanja</h3>
        <ul className="divide-y overflow-hidden rounded-xl border">
          {SETUP_TASK_STEPS.map((step) => {
            const entry = statusById.get(step.id);
            const isDone = Boolean(entry?.done);
            const isSkipped = Boolean(entry?.skipped) && !isDone;
            return (
              <li
                key={step.id}
                className="flex items-center gap-3 px-4 py-3 text-sm"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full",
                    isDone
                      ? "bg-emerald-600 text-white"
                      : isSkipped
                        ? "bg-amber-500/25 text-amber-800 dark:text-amber-200"
                        : "border-2 border-dashed border-muted-foreground/40",
                  )}
                >
                  {isDone ? (
                    <Check className="size-3.5" strokeWidth={3} />
                  ) : isSkipped ? (
                    <SkipForward className="size-3" strokeWidth={3} />
                  ) : null}
                </span>
                <span className="min-w-0 flex-1 font-medium">
                  {step.navTitle}
                </span>
                {isDone ? (
                  <span className="shrink-0 text-emerald-700 dark:text-emerald-300">
                    Riješeno
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onGoTo(step.id)}
                  >
                    {isSkipped ? "Preskočeno" : "Dovrši"}
                    <ArrowUpRight className="size-4" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <StepHint>
        Kad pritisnete „Završi vodič”, nestat će iz izbornika. Sve postavke
        ostaju, a vodič vraćate u{" "}
        <Link
          href={`${adminBase}/postavke`}
          className="font-medium underline underline-offset-4"
        >
          Postavke
        </Link>{" "}
        kad god poželite.
      </StepHint>
    </div>
  );
}
