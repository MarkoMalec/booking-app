"use client";

import { useCallback } from "react";
import { usePathname } from "next/navigation";
import { adminPath, parseAdminPathname } from "~/lib/admin/routes";

export function useAdminPath() {
  const pathname = usePathname();
  const scope = parseAdminPathname(pathname);

  return useCallback(
    (path = "") =>
      scope?.locationSlug
        ? adminPath(scope.businessSlug, scope.locationSlug, path)
        : `/admin${path ? `/${path.replace(/^\/+/, "")}` : ""}`,
    [scope?.businessSlug, scope?.locationSlug],
  );
}
