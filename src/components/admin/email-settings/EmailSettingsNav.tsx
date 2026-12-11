"use client";

import { Mail, Palette, Send } from "lucide-react";
import { SectionTabs, type SectionTab } from "~/components/admin/SectionTabs";
import { useAdminPath } from "~/lib/admin/useAdminPath";

/** Client-side for the same reason as `LocationSettingsNav`: the icons. */
export function EmailSettingsNav() {
  const scopedAdminPath = useAdminPath();
  const base = (path: string) =>
    scopedAdminPath(`postavke/poslovanje/poruke/${path}`);
  const tabs: SectionTab[] = [
    { label: "Automatske poruke", href: base("automatizacija"), icon: Send },
    { label: "Predlošci", href: base("predlosci"), icon: Mail },
    { label: "Izgled", href: base("izgled"), icon: Palette },
  ];
  return <SectionTabs tabs={tabs} ariaLabel="E-mail postavke" />;
}
