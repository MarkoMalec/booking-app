import Link from "next/link";
import { Badge } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";
import { plural } from "~/lib/dashboard/labels";
import type { OverviewAutomation } from "~/lib/dashboard/types";

/**
 * What the system did on its own today. Reporting, not work, so it stays one
 * line until opened.
 */
export function AutomationSummary({
  automation,
  canViewWaitlist,
}: {
  automation: OverviewAutomation;
  canViewWaitlist: boolean;
}) {
  const facts = [
    `${automation.remindersSentToday} ${plural(automation.remindersSentToday, "podsjetnik poslan", "podsjetnika poslana", "podsjetnika poslano")}`,
    ...(canViewWaitlist
      ? [
          `${automation.offersSentToday} ${plural(automation.offersSentToday, "ponuda", "ponude", "ponuda")} s liste čekanja`,
        ]
      : []),
    `${automation.onlineBookingsToday} ${plural(automation.onlineBookingsToday, "online rezervacija", "online rezervacije", "online rezervacija")}`,
  ];
  const switches = [
    {
      on: automation.confirmationEnabled,
      label: automation.confirmationEnabled
        ? "Potvrde se šalju"
        : "Potvrde isključene",
      href: automation.emailSettingsHref,
    },
    {
      on: automation.reminderEnabled,
      label: automation.reminderEnabled
        ? `Podsjetnik ${automation.reminderLead}`
        : "Podsjetnici isključeni",
      href: automation.emailSettingsHref,
    },
    ...(automation.waitlistEnabled === null
      ? []
      : [
          {
            on: automation.waitlistEnabled,
            label: automation.waitlistEnabled
              ? `Lista čekanja: ${automation.waitlistModeLabel}`
              : "Lista čekanja isključena",
            href: automation.waitlistSettingsHref,
          },
        ]),
  ];

  return (
    <Card>
      <details className="px-5 py-3.5">
        <summary className="cursor-pointer text-sm font-medium">
          Automatika danas{" "}
          <span className="font-normal text-muted-foreground">
            · {facts.join(" · ")}
          </span>
        </summary>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {automation.waitlistFilled30d > 0 && (
            <Badge variant="neutral">
              {automation.waitlistFilled30d} spašenih termina u 30 dana
            </Badge>
          )}
          {switches.map((item) => (
            <Link key={item.label} href={item.href}>
              <Badge variant={item.on ? "ok" : "neutral"}>{item.label}</Badge>
            </Link>
          ))}
        </div>
      </details>
    </Card>
  );
}
