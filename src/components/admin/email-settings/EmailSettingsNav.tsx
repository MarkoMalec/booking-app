"use client";

import { usePathname, useRouter } from "next/navigation";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { useAdminPath } from "~/lib/admin/useAdminPath";

const SECTIONS = [
  { path: "automatizacija", label: "Automatske poruke" },
  { path: "predlosci", label: "Tekst poruka" },
  { path: "izgled", label: "Izgled" },
];

/** The three pages of one record, switched like views of the same thing. */
export function EmailSettingsNav() {
  const router = useRouter();
  const pathname = usePathname();
  const scopedAdminPath = useAdminPath();
  const href = (path: string) =>
    scopedAdminPath(`postavke/poslovanje/poruke/${path}`);
  const active = SECTIONS.find((section) =>
    pathname.startsWith(href(section.path)),
  )?.path;

  return (
    <ToggleGroup
      type="single"
      variant="segmented"
      size="sm"
      value={active}
      onValueChange={(next) => next && router.push(href(next))}
      aria-label="Odjeljak"
    >
      {SECTIONS.map((section) => (
        <ToggleGroupItem key={section.path} value={section.path}>
          {section.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
