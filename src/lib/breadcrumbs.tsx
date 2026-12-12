"use client";

import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "~/components/ui/breadcrumb";
import { adminPath, parseAdminPathname } from "~/lib/admin/routes";
import { NAV_GROUP_LABELS, destinationForPath } from "~/lib/admin/navigation";
import { cn } from "~/lib/utils";

/** Pages that are reachable but have no entry in the navigation registry. */
const UNLISTED_PAGES: Record<string, string> = {
  vodic: "Vodič za postavljanje",
  termini: "Termini",
};

/**
 * Where you are, in words: at most "Section › Page", read from the same
 * registry as the sidebar, plus "Detalji" on a page below a list.
 */
const BreadcrumbNavigation = ({ className }: { className?: string }) => {
  const pathname = usePathname();
  const scope = parseAdminPathname(pathname);
  if (!scope?.locationSlug) return null;

  const path = pathname.split("/").filter(Boolean).slice(3).join("/");
  const match = destinationForPath(path);
  const href = (to: string) =>
    adminPath(scope.businessSlug, scope.locationSlug!, to);

  const crumbs: Array<{ label: string; href?: string }> = match
    ? [
        match.destination.group === "postavke"
          ? { label: NAV_GROUP_LABELS.postavke, href: href("postavke") }
          : { label: NAV_GROUP_LABELS[match.destination.group] },
        ...(match.page.id === "all-settings"
          ? []
          : [{ label: match.page.label, href: href(match.page.path) }]),
        ...(path !== match.page.path ? [{ label: "Detalji" }] : []),
      ]
    : [{ label: UNLISTED_PAGES[path.split("/")[0] ?? ""] ?? "Pregled" }];

  return (
    <Breadcrumb className={cn("min-w-0", className)}>
      {/* On phones only the current page shows, so the header never overflows. */}
      <BreadcrumbList className="min-w-0 flex-nowrap">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <BreadcrumbItem
              key={`${crumb.label}-${index}`}
              className={cn("min-w-0", !isLast && "hidden sm:inline-flex")}
            >
              {index > 0 && (
                <BreadcrumbSeparator className="hidden shrink-0 sm:block" />
              )}
              {isLast ? (
                <span
                  className="truncate font-medium text-foreground"
                  aria-current="page"
                >
                  {crumb.label}
                </span>
              ) : crumb.href ? (
                <BreadcrumbLink href={crumb.href} className="whitespace-nowrap">
                  {crumb.label}
                </BreadcrumbLink>
              ) : (
                <span className="whitespace-nowrap">{crumb.label}</span>
              )}
            </BreadcrumbItem>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export default BreadcrumbNavigation;
