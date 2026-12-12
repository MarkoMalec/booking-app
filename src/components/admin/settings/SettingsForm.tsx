"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { SettingsSaveBar } from "~/components/admin/settings/SettingsSaveBar";
import { countChanges } from "~/lib/admin/unsaved-changes";

/** How many locations the member manages; set by the location settings layout. */
const ManagedLocationCount = createContext(0);
export const ManagedLocationCountProvider = ManagedLocationCount.Provider;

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
  endpoint = "/api/admin/scheduling/settings",
  applyToAllLocations = false,
}: {
  initial: T;
  /** The request body for this page — only the keys this page owns. */
  toPatch: (value: T) => Record<string, unknown>;
  children: (value: T, patch: (next: Partial<T>) => void) => ReactNode;
  savedMessage?: string;
  disabled?: boolean;
  /** Where the PUT goes; the location scheduling settings by default. */
  endpoint?: string;
  /** Offer to write this page to every managed location (`?scope=all`). */
  applyToAllLocations?: boolean;
}) {
  const router = useRouter();
  const locationCount = useContext(ManagedLocationCount);
  const [confirmAll, setConfirmAll] = useState(false);
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const changes = countChanges(saved, value);
  const dirty = changes > 0;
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

  const save = async (all = false) => {
    setSaving(true);
    try {
      const response = await fetch(all ? `${endpoint}?scope=all` : endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPatch(value)),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      setSaved(value);
      toast.success(
        all ? `Primijenjeno na sve lokacije (${locationCount}).` : savedMessage,
      );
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
      <SettingsSaveBar
        changes={changes}
        saving={saving}
        disabled={disabled}
        onSave={() => void save()}
        onReset={() => setValue(saved)}
      >
        {applyToAllLocations && locationCount > 1 && (
          <Button
            type="button"
            variant="outline"
            disabled={saving || disabled}
            onClick={() => setConfirmAll(true)}
            className={
              dirty
                ? "border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                : undefined
            }
          >
            Primijeni na sve lokacije
          </Button>
        )}
      </SettingsSaveBar>
      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={`Primijeniti na sve lokacije (${locationCount})?`}
        description="Postavke s ove stranice zamijenit će iste postavke na svim lokacijama koje vodite. Ostale postavke se ne mijenjaju."
        confirmLabel="Primijeni na sve"
        onConfirm={() => save(true)}
      />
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
              <h2 className="text-base font-semibold">{title}</h2>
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
