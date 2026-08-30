import Link from "next/link";
import {
  BellRing,
  Bot,
  Globe,
  Send,
  Settings2,
  UserPlus,
  Wand2,
} from "lucide-react";
import { cn } from "~/lib/utils";
import type { OverviewAutomation } from "~/lib/dashboard/types";
import { SectionCard } from "./SectionCard";

/**
 * The night shift, reported back.
 *
 * The app books, confirms, reminds and refills freed slots without being
 * asked, which is exactly why staff need one place that says what it did while
 * they were not looking -- and which of those switches is currently off.
 */
export function AutomationSummary({
  automation,
  canViewWaitlist,
}: {
  automation: OverviewAutomation;
  canViewWaitlist: boolean;
}) {
  const metrics = [
    {
      icon: Globe,
      value: automation.onlineBookingsToday,
      label: "Online rezervacija danas",
    },
    {
      icon: Send,
      value: automation.remindersSentToday,
      label: "Poslanih podsjetnika",
      hint: automation.remindersQueued
        ? `${automation.remindersQueued} u redu za 24 h`
        : undefined,
    },
    ...(canViewWaitlist
      ? [
          {
            icon: BellRing,
            value: automation.offersSentToday,
            label: "Ponuda s liste čekanja",
          },
          {
            icon: Wand2,
            value: automation.waitlistFilled30d,
            label: "Spašenih termina (30 dana)",
          },
        ]
      : []),
    ...(automation.newClients7d
      ? [
          {
            icon: UserPlus,
            value: automation.newClients7d,
            label: "Novih klijenata (7 dana)",
          },
        ]
      : []),
  ];

  return (
    <SectionCard
      title="Automatika"
      description="Što je sustav odradio sam, bez vašeg klika."
      icon={Bot}
      action={{ label: "Postavke", href: automation.emailSettingsHref }}
      contentClassName="pt-0"
    >
      <div className="grid grid-cols-2 gap-2">
        {metrics.map((metric, index) => (
          <div
            key={metric.label}
            className={cn(
              "rounded-xl border bg-background/40 p-3",
              // A lone trailing tile reads as a mistake; let it fill the row.
              index === metrics.length - 1 &&
                metrics.length % 2 === 1 &&
                "col-span-2",
            )}
          >
            <metric.icon className="size-4 text-primary" />
            <p className="mt-2 text-2xl font-semibold leading-none tabular-nums">
              {metric.value}
            </p>
            <p className="mt-1.5 text-xs leading-tight text-muted-foreground">
              {metric.label}
            </p>
            {metric.hint && (
              <p className="mt-1 text-[11px] leading-tight text-primary">
                {metric.hint}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-2 border-t pt-4">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Trenutne postavke
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Toggle
            on={automation.confirmationEnabled}
            onLabel="Potvrde se šalju"
            offLabel="Potvrde isključene"
            href={automation.emailSettingsHref}
          />
          <Toggle
            on={automation.reminderEnabled}
            onLabel={`Podsjetnik ${automation.reminderLead}`}
            offLabel="Podsjetnici isključeni"
            href={automation.emailSettingsHref}
          />
          {automation.waitlistEnabled !== null && (
            <Toggle
              on={automation.waitlistEnabled}
              onLabel={`Lista čekanja: ${automation.waitlistModeLabel}`}
              offLabel="Lista čekanja isključena"
              href={automation.waitlistSettingsHref}
            />
          )}
        </div>
      </div>
    </SectionCard>
  );
}

function Toggle({
  on,
  onLabel,
  offLabel,
  href,
}: {
  on: boolean;
  onLabel: string;
  offLabel: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-80",
        on ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          on ? "bg-primary" : "bg-muted-foreground/50",
        )}
      />
      {on ? onLabel : offLabel}
      {!on && <Settings2 className="size-3" />}
    </Link>
  );
}
