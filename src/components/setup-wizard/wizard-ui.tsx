"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Check, Info, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

/**
 * The guide's shared vocabulary.
 *
 * Every step is built from these four pieces, which is what keeps nine
 * different screens feeling like one walkthrough: the same green "done"
 * language, the same "you will find this later in…" note, the same footer.
 * A new step gets the look for free.
 */

/** Green when the step's work is finished, muted while it is still open. */
export function StepStateBanner({
  done,
  doneLabel,
  openLabel,
}: {
  done: boolean;
  doneLabel: string;
  openLabel: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
        done
          ? "border-emerald-600/25 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
          : "border-border bg-muted/40 text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
          done
            ? "bg-emerald-600 text-white"
            : "border-2 border-dashed border-muted-foreground/40",
        )}
      >
        {done ? <Check className="size-3.5" strokeWidth={3} /> : null}
      </span>
      <span className="font-medium leading-relaxed">
        {done ? doneLabel : openLabel}
      </span>
    </div>
  );
}

/**
 * "Where does this live once the guide is gone?"
 *
 * The single most valuable line on every step: it turns the walkthrough into a
 * map of the dashboard instead of a one-off form the owner can never find
 * again.
 */
export function WhereToFindLater({
  label,
  href,
}: {
  label: string;
  href: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-background/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2.5 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary/70" aria-hidden />
        <span>
          Ovo kasnije mijenjate u{" "}
          <span className="font-medium text-foreground">{label}</span>.
        </span>
      </p>
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="shrink-0 self-start text-primary hover:text-primary sm:self-auto"
      >
        <Link href={href} target="_blank" rel="noreferrer">
          Otvori
          <ArrowUpRight className="size-4" />
        </Link>
      </Button>
    </div>
  );
}

/** A soft, quiet hint. Used sparingly — one per step at most. */
export function StepHint({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-accent/50 px-4 py-3 text-sm leading-relaxed text-accent-foreground/90">
      {children}
    </p>
  );
}

/** A titled block inside a step, for steps that hold more than one thing. */
export function StepSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * The one primary action on a step, always in the same place and always with a
 * visible pending state — the guide is used by people for whom a button that
 * looks like it did nothing is a dead end.
 */
export function SaveButton({
  saving,
  disabled,
  children = "Spremi",
  onClick,
  className,
}: {
  saving: boolean;
  disabled?: boolean;
  children?: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      size="lg"
      onClick={onClick}
      disabled={saving || disabled}
      className={cn("min-w-[9rem]", className)}
    >
      {saving && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </Button>
  );
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
