"use client";

import { usePathname } from "next/navigation";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { destinationForPath } from "~/lib/admin/navigation";

/**
 * The header of whichever location settings page is open. It lives in the
 * section layout, so it stays on screen while the form below loads.
 */
export function LocationSettingsHeader({
  locationName,
}: {
  locationName: string;
}) {
  const path = usePathname().split("/").filter(Boolean).slice(3).join("/");
  const page = destinationForPath(path)?.page;

  return (
    <PageHeader
      eyebrow={`Postavke · Lokacija ${locationName}`}
      title={page?.label}
      description={page?.description}
    />
  );
}
