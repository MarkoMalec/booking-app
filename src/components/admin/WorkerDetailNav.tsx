"use client";

import {
  CalendarClock,
  LayoutDashboard,
  Scissors,
  UserRound,
} from "lucide-react";
import { SectionTabs, type SectionTab } from "~/components/admin/SectionTabs";
import { useAdminPath } from "~/lib/admin/useAdminPath";

export function WorkerDetailNav({
  userId,
  canManageProfile,
  canManageSchedule,
}: {
  userId: string;
  canManageProfile: boolean;
  canManageSchedule: boolean;
}) {
  const scopedAdminPath = useAdminPath();
  const base = scopedAdminPath(`djelatnici/${userId}`);
  const tabs: SectionTab[] = [
    { label: "Pregled", href: base, icon: LayoutDashboard },
    ...(canManageProfile
      ? [
          { label: "Profil i račun", href: `${base}/profil`, icon: UserRound },
          {
            label: "Usluge i trajanja",
            href: `${base}/usluge`,
            icon: Scissors,
          },
        ]
      : []),
    ...(canManageSchedule
      ? [
          {
            label: "Raspored",
            href: `${base}/raspored`,
            icon: CalendarClock,
          },
        ]
      : []),
  ];
  return (
    <SectionTabs
      tabs={tabs}
      ariaLabel="Odjeljci djelatnika"
      className="-mx-0.5"
    />
  );
}
