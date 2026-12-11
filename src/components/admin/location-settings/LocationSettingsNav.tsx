"use client";

import {
  CalendarClock,
  CalendarX2,
  ClipboardList,
  Hourglass,
  Wand2,
} from "lucide-react";
import { SectionTabs, type SectionTab } from "~/components/admin/SectionTabs";
import { useAdminPath } from "~/lib/admin/useAdminPath";

/**
 * The tab row is defined here rather than in the layout because icons are
 * React components: a server component can render one, but it cannot hand one
 * to a client component as a prop.
 */
export function LocationSettingsNav() {
  const scopedAdminPath = useAdminPath();
  const base = (path: string) => scopedAdminPath(`postavke/lokacija/${path}`);
  const tabs: SectionTab[] = [
    {
      label: "Radno vrijeme",
      href: base("radno-vrijeme"),
      icon: CalendarClock,
    },
    {
      label: "Pravila rezervacija",
      href: base("pravila"),
      icon: ClipboardList,
    },
    { label: "Ponuda termina", href: base("ponuda-termina"), icon: Wand2 },
    { label: "Otkazivanje", href: base("otkazivanje"), icon: CalendarX2 },
    { label: "Lista čekanja", href: base("lista-cekanja"), icon: Hourglass },
  ];
  return <SectionTabs tabs={tabs} ariaLabel="Postavke lokacije" />;
}
