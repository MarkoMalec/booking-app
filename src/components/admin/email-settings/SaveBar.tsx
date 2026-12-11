"use client";

import { Check, LoaderCircle, RotateCcw, Save } from "lucide-react";
import { Button } from "~/components/ui/button";
import { DEFAULT_EMAIL_AUTOMATION } from "~/lib/email/automation";
import { DEFAULT_EMAIL_TEMPLATE_SETTINGS } from "~/lib/email/design";
import { useEmailSettings } from "./context";

/**
 * The one Save for the whole section.
 *
 * It lives in the layout, not in a page: the three pages edit slices of a
 * single record, so a per-page button would have to either save the other
 * pages' unsaved work silently or throw it away. One bar, always visible,
 * always saying whether there is anything to save.
 */
export function EmailSettingsSaveBar() {
  const { dirty, saving, error, save, reset, setValue, setAutomation } =
    useEmailSettings();

  return (
    <div className="sticky bottom-0 z-30 -mx-1 flex flex-wrap items-center gap-3 rounded-xl border bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <p className="mr-auto text-sm text-muted-foreground">
        {error ? (
          <span className="text-destructive">{error}</span>
        ) : dirty ? (
          "Imate nespremljene promjene."
        ) : (
          "Sve je spremljeno."
        )}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={saving}
        onClick={() => {
          setValue(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
          setAutomation(DEFAULT_EMAIL_AUTOMATION);
        }}
      >
        <RotateCcw className="mr-2 size-4" />
        Sloth zadano
      </Button>
      {dirty && (
        <Button type="button" variant="ghost" disabled={saving} onClick={reset}>
          Odbaci
        </Button>
      )}
      <Button
        type="button"
        disabled={!dirty || saving || Boolean(error)}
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
  );
}
