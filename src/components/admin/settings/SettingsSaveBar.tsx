"use client";

import type { ReactNode } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { unsavedLabel } from "~/lib/admin/unsaved-changes";
import { cn } from "~/lib/utils";

/**
 * The one sticky save bar for every settings page. It turns dark while there
 * is something to save, so an edit far above never goes unnoticed.
 */
export function SettingsSaveBar({
  changes,
  details = [],
  saving,
  error,
  disabled = false,
  onSave,
  onReset,
  children,
}: {
  /** How many changes are unsaved; 0 shows the saved state. */
  changes: number;
  /** What changed, named for the reader ("subota", "Tekst poruka"). */
  details?: string[];
  saving: boolean;
  error?: string | null;
  disabled?: boolean;
  onSave: () => void;
  onReset: () => void;
  /** Extra actions, shown before Poništi. */
  children?: ReactNode;
}) {
  const dirty = changes > 0;

  return (
    <div
      className={cn(
        "sticky bottom-[calc(1rem+var(--island-space))] z-30 flex flex-wrap items-center gap-2.5 rounded-xl border px-4 py-3",
        dirty
          ? "border-primary bg-primary text-primary-foreground shadow-lg"
          : // Phones have no room for a bar that only says all is well: it
            // waits at the end of the form until there is something to save.
            "bg-card max-lg:static",
      )}
    >
      <p
        className={cn("mr-auto text-sm", !dirty && "text-chart-2")}
        role="status"
      >
        {error ? (
          <span className={dirty ? undefined : "text-destructive"}>
            {error}
          </span>
        ) : dirty ? (
          `${unsavedLabel(changes)}${details.length ? `: ${details.join(", ")}` : ""}`
        ) : (
          <>
            <Check className="mr-1.5 inline size-4" aria-hidden="true" />
            Sve je spremljeno
          </>
        )}
      </p>
      {children}
      {dirty && (
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onReset}
          className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
        >
          Poništi
        </Button>
      )}
      <Button
        type="button"
        variant={dirty ? "default" : "outline"}
        disabled={!dirty || saving || disabled || Boolean(error)}
        onClick={onSave}
        className={cn(
          dirty &&
            "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent/90",
        )}
      >
        {saving && <LoaderCircle className="size-4 animate-spin" />}
        Spremi
      </Button>
    </div>
  );
}
