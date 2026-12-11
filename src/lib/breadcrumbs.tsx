"use client";

import { Home } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "~/components/ui/breadcrumb";
import { adminPath, parseAdminPathname } from "~/lib/admin/routes";
import { ADMIN_SEGMENT_LABELS } from "~/lib/admin/navigation";
import { cn } from "~/lib/utils";

/**
 * Where you are, in words.
 *
 * Segment labels come from the same registry the sidebar and the palette read,
 * so a renamed route is renamed here too. Segments that are only a container —
 * `postavke/poslovanje/poruke` has no page of its own worth showing between
 * "Postavke" and the tab you are on — are still listed, because dropping them
 * would make the trail lie about the depth you can climb back through.
 */
const BreadcrumbNavigation = ({ className }: { className?: string }) => {
  const pathname = usePathname();
  const scope = parseAdminPathname(pathname);
  const segments = pathname.split("/").filter(Boolean);
  const routeSegments = scope?.locationSlug ? segments.slice(3) : [];
  const homeHref = scope?.locationSlug
    ? adminPath(scope.businessSlug, scope.locationSlug)
    : "/admin";

  const crumbs = routeSegments.map((segment, index) => {
    const isWorkerId = routeSegments[index - 1] === "djelatnici";
    return {
      href: `${homeHref}/${routeSegments.slice(0, index + 1).join("/")}`,
      label: isWorkerId
        ? "Detalji djelatnika"
        : (ADMIN_SEGMENT_LABELS[segment] ?? segment.replace(/-/g, " ")),
      isLast: index === routeSegments.length - 1,
    };
  });

  return (
    <Breadcrumb className={cn("min-w-0", className)}>
      {/*
        On phones the trail is collapsed to "home › current page" so the header
        can never grow wider than the viewport; the full trail returns at sm.
      */}
      <BreadcrumbList className="min-w-0 flex-nowrap">
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink href={homeHref} className="flex items-center">
            <Home className="h-4 w-4" />
            <span className="sr-only">Pregled</span>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {crumbs.map(({ href, label, isLast }) => (
          <BreadcrumbItem
            key={href}
            className={cn("min-w-0", !isLast && "hidden sm:inline-flex")}
          >
            <BreadcrumbSeparator className="shrink-0" />
            {isLast ? (
              <span className="truncate" aria-current="page">
                {label}
              </span>
            ) : (
              <BreadcrumbLink href={href} className="whitespace-nowrap">
                {label}
              </BreadcrumbLink>
            )}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export default BreadcrumbNavigation;
