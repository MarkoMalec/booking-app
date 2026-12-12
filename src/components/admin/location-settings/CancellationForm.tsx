"use client";

import { Switch } from "~/components/ui/switch";
import {
  SettingsCard,
  SettingsForm,
} from "~/components/admin/settings/SettingsForm";

const CUTOFFS = [
  { value: 0, label: "Do samog početka" },
  { value: 120, label: "2 sata prije" },
  { value: 240, label: "4 sata prije" },
  { value: 720, label: "12 sati prije" },
  { value: 1440, label: "24 sata prije" },
  { value: 2880, label: "2 dana prije" },
  { value: 10080, label: "7 dana prije" },
];

export type CancellationValue = {
  clientCancellationEnabled: boolean;
  clientCancellationCutoffMinutes: number;
};

export function CancellationForm({ initial }: { initial: CancellationValue }) {
  return (
    <SettingsForm
      applyToAllLocations
      initial={initial}
      savedMessage="Pravila otkazivanja su spremljena."
      toPatch={(value) => ({
        clientCancellationEnabled: value.clientCancellationEnabled,
        clientCancellationCutoffMinutes: value.clientCancellationCutoffMinutes,
      })}
    >
      {(value, patch) => (
        <SettingsCard
          title="Klijent otkazuje sam"
          description="Iz poveznice koju dobije pri rezervaciji. Termin se odmah oslobađa i nudi listi čekanja."
          action={
            <label className="flex shrink-0 items-center gap-3 text-sm">
              <span className="font-medium">
                {value.clientCancellationEnabled ? "Uključeno" : "Isključeno"}
              </span>
              <Switch
                checked={value.clientCancellationEnabled}
                onCheckedChange={(clientCancellationEnabled) =>
                  patch({ clientCancellationEnabled })
                }
              />
            </label>
          }
        >
          {value.clientCancellationEnabled ? (
            <label className="block max-w-sm text-sm font-medium">
              Najkasnije otkazivanje
              <select
                className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3"
                value={value.clientCancellationCutoffMinutes}
                onChange={(event) =>
                  patch({
                    clientCancellationCutoffMinutes: Number(event.target.value),
                  })
                }
              >
                {CUTOFFS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-muted-foreground">
                Nakon toga poveznica upućuje klijenta da vas nazove, pa termin
                preblizu početka ne ostane prazan bez vašeg znanja.
              </span>
            </label>
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Klijenti ne mogu otkazati sami. Svako otkazivanje ide preko vas, a
              termin ostaje zauzet dok ga netko ne oslobodi u kalendaru.
            </p>
          )}
        </SettingsCard>
      )}
    </SettingsForm>
  );
}
