"use client";

import { useState, useEffect } from "react";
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

type BreadcrumbNavigationProps = {
  className?: string;
};

const BreadcrumbNavigation = ({ className }: BreadcrumbNavigationProps) => {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const generateBreadcrumbs = () => {
    const segments = pathname.split("/").filter((segment) => segment !== "");
    const scope = parseAdminPathname(pathname);
    const routeSegments = scope?.locationSlug ? segments.slice(3) : [];
    const base = scope?.locationSlug
      ? adminPath(scope.businessSlug, scope.locationSlug)
      : "/admin";

    const labels: Record<string, string> = {
      admin: "Admin",
      termini: "Termini",
      kalendar: "Kalendar",
      djelatnici: "Djelatnici",
      klijenti: "Klijenti",
      postavke: "Postavke",
      salon: "Salon",
      usluge: "Usluge i kategorije",
      raspored: "Raspored",
      booking: "Izgled booking forme",
      widget: "Instalacija widgeta",
      identitet: "Identitet",
      "email-predlosci": "E-mail predlošci",
      smjene: "Planer smjena",
      odsutnosti: "Odsutnosti",
      profil: "Profil i račun",
    };

    const breadcrumbs = routeSegments.map((segment, index) => {
      const href = `${base}/${routeSegments.slice(0, index + 1).join("/")}`;
      const isWorkerId = routeSegments[index - 1] === "djelatnici";
      const label = isWorkerId
        ? "Detalji djelatnika"
        : (labels[segment] ?? segment.replace(/-/g, " "));
      const isLastItem = index === routeSegments.length - 1;

      return {
        href,
        label,
        isLastItem,
      };
    });

    return breadcrumbs;
  };

  const breadcrumbs = generateBreadcrumbs();

  if (!breadcrumbs.length || !mounted) {
    return null;
  }

  const scope = parseAdminPathname(pathname);
  const homeHref = scope?.locationSlug
    ? adminPath(scope.businessSlug, scope.locationSlug)
    : "/admin";

  if (pathname === homeHref) {
    return (
      <Breadcrumb className={className}>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href={homeHref} className="flex items-center">
              <Home className="h-4 w-4" />
            </BreadcrumbLink>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    );
  }

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href={homeHref} className="flex items-center">
            <Home className="h-4 w-4" />
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {breadcrumbs.map(({ href, label, isLastItem }) => {
          return (
            <BreadcrumbItem key={href}>
              {isLastItem ? (
                label.replace(/-/g, " ")
              ) : (
                <>
                  <BreadcrumbLink href={href}>
                    {label.replace(/-/g, "")}
                  </BreadcrumbLink>
                  <BreadcrumbSeparator />
                </>
              )}
            </BreadcrumbItem>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export default BreadcrumbNavigation;
