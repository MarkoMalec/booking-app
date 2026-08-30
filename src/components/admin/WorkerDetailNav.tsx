"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  LayoutDashboard,
  Scissors,
  UserRound,
} from "lucide-react";
import { cn } from "~/lib/utils";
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
  const pathname = usePathname();
  const scopedAdminPath = useAdminPath();
  const base = scopedAdminPath(`djelatnici/${userId}`);
  const items = [
    { label: "Pregled", href: base, icon: LayoutDashboard },
    ...(canManageProfile
      ? [
          { label: "Profil i račun", href: `${base}/profil`, icon: UserRound },
          {
            label: "Usluge i trajanja",
            href: `${base}/usluge`,
            icon: Scissors,
          },
        ]
      : []),
    ...(canManageSchedule
      ? [
          {
            label: "Raspored",
            href: `${base}/raspored`,
            icon: CalendarClock,
          },
        ]
      : []),
  ];
  return (
    <nav className="-mx-0.5 flex gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-background hover:text-foreground",
              active && "bg-background text-foreground shadow-sm",
            )}
          >
            <item.icon className="size-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
