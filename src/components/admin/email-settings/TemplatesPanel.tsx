"use client";

import { Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import {
  EMAIL_LAYOUTS,
  EMAIL_LAYOUT_LABELS,
  EMAIL_TEMPLATE_LABELS,
  EMAIL_TEMPLATE_TYPES,
} from "~/lib/email/design";
import { cn } from "~/lib/utils";
import { useEmailSettings } from "./context";

/**
 * One message at a time.
 *
 * Picking which message you are editing is a navigation act, so it reads as a
 * list of messages rather than a strip of tabs: seven names in a scrollable
 * row all look alike, while a list can say what each message is for.
 */
export function TemplatesPanel() {
  const { value, activeType, setActiveType, setTemplateOptions } =
    useEmailSettings();
  const options = value.templates[activeType];

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Poruka</CardTitle>
          <p className="text-sm text-muted-foreground">
            Odaberite poruku, pa joj podesite raspored. Boje i tipografija su
            zajedničke i uređuju se pod „Izgled“.
          </p>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {EMAIL_TEMPLATE_TYPES.map((type) => {
            const active = type === activeType;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveType(type)}
                className={cn(
                  "rounded-xl border p-3 text-left transition",
                  active
                    ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                    : "hover:border-primary/40",
                )}
              >
                <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                  {EMAIL_TEMPLATE_LABELS[type].name}
                  {active && <Check className="size-4 shrink-0 text-primary" />}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {EMAIL_TEMPLATE_LABELS[type].description}
                </span>
              </button>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {EMAIL_TEMPLATE_LABELS[activeType].name}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {EMAIL_TEMPLATE_LABELS[activeType].description}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">
              Raspored
            </Label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {EMAIL_LAYOUTS.map((layout) => {
                const active = options.layout === layout;
                return (
                  <button
                    key={layout}
                    type="button"
                    onClick={() => setTemplateOptions({ layout })}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      active
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "hover:border-primary/40",
                    )}
                  >
                    <span className="flex items-center justify-between text-sm font-semibold">
                      {EMAIL_LAYOUT_LABELS[layout].name}
                      {active ? (
                        <Check className="size-4 text-primary" />
                      ) : null}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {EMAIL_LAYOUT_LABELS[layout].description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
            <span>
              <span className="block text-sm font-medium">
                Poveznica na Google Kalendar
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {activeType === "BOOKING_CANCELLED"
                  ? "Umjesto poveznice prikazuje se podsjetnik da termin uklone iz kalendara."
                  : "Prikazuje gumb kojim klijent dodaje termin u svoj kalendar."}
              </span>
            </span>
            <Switch
              checked={options.includeCalendarLink}
              onCheckedChange={(includeCalendarLink) =>
                setTemplateOptions({ includeCalendarLink })
              }
            />
          </label>
        </CardContent>
      </Card>
    </div>
  );
}
