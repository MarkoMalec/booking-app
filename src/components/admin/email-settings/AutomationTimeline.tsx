"use client";

import {
  BellRing,
  CalendarCheck2,
  CalendarX2,
  Hourglass,
  Send,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { reminderLeadLabel } from "~/lib/email/automation";
import { cn } from "~/lib/utils";
import { useEmailSettings } from "./context";

/**
 * What the automation settings actually add up to, from the client's side.
 *
 * The toggles on the left say what may be sent; this says what a real client
 * will receive and when — including the two messages that are never optional,
 * so their absence from the list of switches does not read as a gap.
 */
export function AutomationTimeline() {
  const { automation } = useEmailSettings();
  const steps = [
    {
      icon: CalendarCheck2,
      when: "Odmah po rezervaciji",
      title: "Rezervacija potvrđena",
      on: automation.sendBookingConfirmed,
    },
    {
      icon: BellRing,
      when: reminderLeadLabel(automation.reminderLeadMinutes),
      title: "Podsjetnik na termin",
      on: automation.sendBookingReminder,
    },
    {
      icon: Send,
      when: "Samo na vašu radnju",
      title: "Rezervacija promijenjena",
      on: true,
      always: "Šalje se isključivo gumbom „Obavijesti klijenta“.",
    },
    {
      icon: CalendarX2,
      when: "Kod otkazivanja",
      title: "Rezervacija otkazana",
      on: true,
      always: automation.notifyOnCancelByDefault
        ? "Kvačica u dijalogu otkazivanja počinje uključena."
        : "Kvačicu u dijalogu otkazivanja uključujete ručno.",
    },
    {
      icon: Hourglass,
      when: "Kod prijave na listu",
      title: "Lista čekanja — prijava",
      on: automation.sendWaitlistJoined,
    },
    {
      icon: Send,
      when: "Čim se termin oslobodi",
      title: "Lista čekanja — ponuda",
      on: true,
      always: "Uvijek se šalje — bez nje lista čekanja ne radi.",
    },
    {
      icon: XCircle,
      when: "Kad prijava istekne",
      title: "Lista čekanja — zatvoreno",
      on: automation.sendWaitlistClosed,
    },
  ];

  return (
    <Card className="xl:sticky xl:top-4">
      <CardHeader>
        <CardTitle className="text-lg">Što klijent prima</CardTitle>
        <p className="text-sm text-muted-foreground">
          Redoslijed poruka kroz život jednog termina, s trenutačnim postavkama.
        </p>
      </CardHeader>
      <CardContent>
        <ol className="relative space-y-1 border-l pl-5">
          {steps.map((step) => (
            <li key={step.title} className="relative py-2">
              <span
                className={cn(
                  "absolute left-[-1.6rem] flex size-6 items-center justify-center rounded-full border bg-background",
                  step.on
                    ? "border-primary/40 text-primary"
                    : "text-muted-foreground/50",
                )}
              >
                <step.icon className="size-3.5" />
              </span>
              <p
                className={cn(
                  "text-sm font-medium",
                  !step.on && "text-muted-foreground line-through",
                )}
              >
                {step.title}
              </p>
              <p className="text-xs text-muted-foreground">
                {step.on ? step.when : "Isključeno"}
                {step.always ? ` · ${step.always}` : ""}
              </p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
