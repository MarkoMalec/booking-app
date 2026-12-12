"use client";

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
    { label: "Pregled", href: base },
    ...(canManageProfile
      ? [
          { label: "Profil", href: `${base}/profil` },
          { label: "Usluge", href: `${base}/usluge` },
        ]
      : []),
    ...(canManageSchedule
      ? [{ label: "Raspored", href: `${base}/raspored` }]
      : []),
  ];
  return <SectionTabs tabs={tabs} ariaLabel="Odjeljci djelatnika" />;
}
