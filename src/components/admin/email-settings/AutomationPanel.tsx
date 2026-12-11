"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import {
  MAX_REMINDER_LEAD_MINUTES,
  MIN_REMINDER_LEAD_MINUTES,
  reminderLeadLabel,
} from "~/lib/email/automation";
import { SliderField } from "./AppearancePanel";
import { useEmailSettings } from "./context";

/**
 * When the system writes to clients on its own.
 *
 * This used to sit as one card in the middle of the e-mail *design* screen,
 * between colour pickers and slider controls — a decision about what leaves
 * your salon, filed under styling. It is its own page now, and the only one in
 * this section whose companion panel shows consequences rather than pixels.
 */
export function AutomationPanel({
  waitlistSettingsHref,
}: {
  waitlistSettingsHref: string;
}) {
  const { automation, setAutomation } = useEmailSettings();

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Termini</CardTitle>
          <p className="text-sm text-muted-foreground">
            Poruka o promjeni termina namjerno nije automatska — šalje se samo
            radnjom „Obavijesti klijenta“ u kalendaru.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <ToggleRow
            title="Potvrda nakon rezervacije"
            description="Klijent odmah dobiva potvrdu termina."
            checked={automation.sendBookingConfirmed}
            onCheckedChange={(sendBookingConfirmed) =>
              setAutomation({ ...automation, sendBookingConfirmed })
            }
          />
          <ToggleRow
            title="Podsjetnik prije termina"
            description={`Šalje se ${reminderLeadLabel(automation.reminderLeadMinutes)} dolaska.`}
            checked={automation.sendBookingReminder}
            onCheckedChange={(sendBookingReminder) =>
              setAutomation({ ...automation, sendBookingReminder })
            }
          />
          {automation.sendBookingReminder && (
            <div className="grid gap-4 rounded-xl border p-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <SliderField
                label="Koliko prije termina"
                unit=" min"
                min={MIN_REMINDER_LEAD_MINUTES}
                max={12 * 60}
                step={15}
                value={Math.min(automation.reminderLeadMinutes, 12 * 60)}
                onChange={(reminderLeadMinutes) =>
                  setAutomation({ ...automation, reminderLeadMinutes })
                }
              />
              <div className="space-y-2">
                <Label htmlFor="reminder-lead">Minuta</Label>
                <Input
                  id="reminder-lead"
                  type="number"
                  className="w-28"
                  min={MIN_REMINDER_LEAD_MINUTES}
                  max={MAX_REMINDER_LEAD_MINUTES}
                  value={automation.reminderLeadMinutes}
                  onChange={(event) =>
                    setAutomation({
                      ...automation,
                      reminderLeadMinutes: Number(event.target.value),
                    })
                  }
                />
              </div>
            </div>
          )}
          <ToggleRow
            title="Obavijest o otkazivanju je unaprijed označena"
            description="Kvačica „Obavijesti klijenta“ u dijalogu otkazivanja počinje uključena."
            checked={automation.notifyOnCancelByDefault}
            onCheckedChange={(notifyOnCancelByDefault) =>
              setAutomation({ ...automation, notifyOnCancelByDefault })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Lista čekanja</CardTitle>
          <p className="text-sm text-muted-foreground">
            Poruka o oslobođenom terminu uvijek se šalje — bez nje lista čekanja
            ne radi. Ovo su poruke oko nje.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <ToggleRow
            title="Potvrda prijave na listu čekanja"
            description="Klijent dobiva potvrdu što je zatražio i poveznicu kojom se može odjaviti."
            checked={automation.sendWaitlistJoined}
            onCheckedChange={(sendWaitlistJoined) =>
              setAutomation({ ...automation, sendWaitlistJoined })
            }
          />
          <ToggleRow
            title="Obavijest o zatvaranju prijave"
            description="Kada traženo razdoblje istekne ili salon ukloni prijavu, klijent to sazna umjesto da čeka uzalud."
            checked={automation.sendWaitlistClosed}
            onCheckedChange={(sendWaitlistClosed) =>
              setAutomation({ ...automation, sendWaitlistClosed })
            }
          />
          <Link
            href={waitlistSettingsHref}
            className="flex items-center justify-between gap-4 rounded-xl border border-dashed p-3 text-sm transition hover:border-primary/50 hover:bg-muted/40"
          >
            <span>
              <span className="block font-medium">Kada i kome se javlja</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Način obavještavanja i rok za odgovor postavljaju se po
                lokaciji.
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onCheckedChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}
