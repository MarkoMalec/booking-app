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
      smjene: "Planer smjena",
      odsutnosti: "Odsutnosti",
      profil: "Profil i račun",
    };

    const breadcrumbs = segments.map((segment, index) => {
      const href = `/${segments.slice(0, index + 1).join("/")}`;
      const isWorkerId = segments[index - 1] === "djelatnici";
      const label = isWorkerId
        ? "Detalji djelatnika"
        : (labels[segment] ?? segment.replace(/-/g, " "));
      const isLastItem = index === segments.length - 1;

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

  if (pathname === "/admin") {
    return (
      <Breadcrumb className={className}>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/admin" className="flex items-center">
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
          <BreadcrumbLink href="/admin" className="flex items-center">
            <Home className="h-4 w-4" />
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {breadcrumbs.map(({ href, label, isLastItem }) => {
          if (label === "Admin") {
            return null;
          }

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
