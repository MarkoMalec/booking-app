"use client";

import {
  SettingsCard,
  SettingsForm,
} from "~/components/admin/settings/SettingsForm";
import { LocationFields, type LocationFormValue } from "./LocationFields";

/** One location's own data, saved with the shared settings bar. */
export function LocationDetailsForm({
  locationId,
  initial,
}: {
  locationId: string;
  initial: LocationFormValue;
}) {
  return (
    <SettingsForm
      initial={initial}
      endpoint={`/api/admin/locations/${locationId}`}
      savedMessage="Podaci lokacije su spremljeni."
      toPatch={(value) => value}
    >
      {(value, patch) => (
        <SettingsCard>
          <LocationFields value={value} onChange={patch} />
        </SettingsCard>
      )}
    </SettingsForm>
  );
}
