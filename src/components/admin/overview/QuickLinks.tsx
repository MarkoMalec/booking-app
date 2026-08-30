import Link from "next/link";
import {
  CalendarClock,
  CalendarOff,
  ContactRound,
  Hourglass,
  MapPinned,
  Scissors,
  Sparkles,
  Zap,
} from "lucide-react";
import type { DashboardOverview } from "~/lib/dashboard/types";
import { SectionCard } from "./SectionCard";

/**
 * The handful of pages people open from the overview, gated by what they may
 * actually do. A link nobody is allowed to follow is worse than no link.
 */
export function QuickLinks({ overview }: { overview: DashboardOverview }) {
  const { base, can } = overview;
  const links = [
    can.viewWaitlist && {
      href: `${base}/lista-cekanja`,
      icon: Hourglass,
      label: "Lista čekanja",
    },
    can.viewClients && {
      href: `${base}/klijenti`,
      icon: ContactRound,
      label: "Klijenti",
    },
    can.viewSchedules && {
      href: `${base}/smjene`,
      icon: CalendarClock,
      label: "Planer smjena",
    },
    can.viewSchedules && {
      href: `${base}/odsutnosti`,
      icon: CalendarOff,
      label: "Odsutnosti",
    },
    can.manageServices && {
      href: `${base}/postavke/poslovanje/usluge`,
      icon: Scissors,
      label: "Usluge",
    },
    can.manageServices && {
      href: `${base}/postavke/booking`,
      icon: Sparkles,
      label: "Online forma",
    },
    overview.isAllLocations &&
      can.viewSchedules && {
        href: `${base}/lokacije`,
        icon: MapPinned,
        label: "Lokacije",
      },
  ].filter(Boolean) as Array<{
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }>;

  if (!links.length) return null;

  return (
    <SectionCard title="Brze poveznice" icon={Zap} contentClassName="pt-0">
      <div className="grid grid-cols-2 gap-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <link.icon className="size-4 shrink-0 text-primary" />
            <span className="truncate">{link.label}</span>
          </Link>
        ))}
      </div>
    </SectionCard>
  );
}
