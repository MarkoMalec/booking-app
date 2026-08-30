import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarOff,
  CheckCircle2,
  Hourglass,
  MailWarning,
  Repeat2,
  ShieldAlert,
  UserX,
} from "lucide-react";
import { cn } from "~/lib/utils";
import type {
  AttentionIcon,
  AttentionItem,
  AttentionTone,
} from "~/lib/dashboard/types";
import { EmptyPanel, SectionCard } from "./SectionCard";

/**
 * The only list on this page that asks for a decision.
 *
 * Everything the automation handled on its own belongs in the automation
 * panel; what lands here is what it could not close without a person.
 */

const ICONS: Record<AttentionIcon, React.ComponentType<{ className?: string }>> = {
  pending: ShieldAlert,
  offer: BellRing,
  waiting: Hourglass,
  transfer: Repeat2,
  absence: CalendarOff,
  unreachable: MailWarning,
  noShow: UserX,
};

const TONES: Record<AttentionTone, string> = {
  urgent: "bg-destructive/10 text-destructive",
  warning: "bg-[hsl(var(--chart-1)/0.14)] text-[hsl(var(--chart-1))]",
  info: "bg-primary/10 text-primary",
};

export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  return (
    <SectionCard
      title="Traži vašu pažnju"
      description={
        items.length
          ? "Stvari koje sustav ne može zatvoriti bez vas."
          : undefined
      }
      icon={ShieldAlert}
      contentClassName="pt-0"
    >
      {items.length === 0 ? (
        <EmptyPanel
          icon={CheckCircle2}
          title="Sve je pod kontrolom"
          hint="Nema termina bez potvrde, ponuda bez odgovora ni zahtjeva na čekanju."
        />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="group flex items-start gap-3 rounded-xl border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
                >
                  <span
                    className={cn("rounded-lg p-2", TONES[item.tone])}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {item.detail}
                    </span>
                  </span>
                  <span className="mt-1 hidden shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground sm:inline-flex">
                    {item.actionLabel}
                    <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
