"use client";

import { SettingsSaveBar } from "~/components/admin/settings/SettingsSaveBar";
import { Button } from "~/components/ui/button";
import { DEFAULT_EMAIL_AUTOMATION } from "~/lib/email/automation";
import { DEFAULT_EMAIL_TEMPLATE_SETTINGS } from "~/lib/email/design";
import { useEmailSettings } from "./context";

/**
 * The one Save for the whole section. The three pages edit slices of one
 * record, so the bar names which of them hold unsaved changes.
 */
export function EmailSettingsSaveBar() {
  const { changes, saving, error, save, reset, setValue, setAutomation } =
    useEmailSettings();

  return (
    <SettingsSaveBar
      changes={changes.count}
      details={changes.sections}
      saving={saving}
      error={error}
      onSave={() => void save()}
      onReset={reset}
    >
      <Button
        type="button"
        variant="ghost"
        disabled={saving}
        onClick={() => {
          setValue(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
          setAutomation(DEFAULT_EMAIL_AUTOMATION);
        }}
      >
        Sloth zadano
      </Button>
    </SettingsSaveBar>
  );
}
