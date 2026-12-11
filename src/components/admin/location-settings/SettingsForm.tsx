"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, RotateCcw, Save } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";

/**
 * One slice of the location settings, saved on its own.
 *
 * Each settings page owns a few related fields and PATCHes only those, so the
 * five pages of this section can be edited in any order without one of them
 * writing back stale copies of the others. The shell is shared so the save
 * bar, the dirty state and the "you have unsaved changes" guard behave the
 * same everywhere instead of being re-invented per page.
 */
export function SettingsForm<T extends object>({
  initial,
  toPatch,
  children,
  savedMessage = "Postavke su spremljene.",
  disabled = false,
}: {
  initial: T;
  /** The request body for this page — only the keys this page owns. */
  toPatch: (value: T) => Record<string, unknown>;
  children: (value: T, patch: (next: Partial<T>) => void) => ReactNode;
  savedMessage?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  // A settings page is easy to leave by accident — the sidebar is one click
  // away — so the browser asks before a full navigation throws the edit away.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/scheduling/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPatch(value)),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      setSaved(value);
      toast.success(savedMessage);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {children(value, (next) =>
        setValue((current) => ({ ...current, ...next })),
      )}
      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-3 rounded-xl border bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <p className="mr-auto text-sm text-muted-foreground">
          {dirty ? "Imate nespremljene promjene." : "Sve je spremljeno."}
        </p>
        {dirty && (
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => setValue(saved)}
          >
            <RotateCcw className="mr-2 size-4" />
            Odbaci
          </Button>
        )}
        <Button
          type="button"
          disabled={!dirty || saving || disabled}
          onClick={() => void save()}
        >
          {saving ? (
            <LoaderCircle className="mr-2 size-4 animate-spin" />
          ) : dirty ? (
            <Save className="mr-2 size-4" />
          ) : (
            <Check className="mr-2 size-4" />
          )}
          {dirty ? "Spremi" : "Spremljeno"}
        </Button>
      </div>
    </div>
  );
}

/**
 * The card every settings group on these pages sits in.
 *
 * `title` is optional because the same group is sometimes shown inside a
 * dialog that has already named it; repeating the heading two lines below
 * itself reads as a mistake.
 */
export function SettingsCard({
  title,
  description,
  children,
  action,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="space-y-5 rounded-xl border bg-card p-4 sm:p-5">
      {(title ?? action) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {title ? (
            <div>
              <h2 className="text-lg font-semibold">{title}</h2>
              {description && (
                <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
          ) : (
            <span />
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
