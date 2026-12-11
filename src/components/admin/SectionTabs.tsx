"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { resolveActiveNavUrl } from "~/lib/admin/routes";
import { cn } from "~/lib/utils";

export type SectionTab = {
  label: string;
  href: string;
  icon?: LucideIcon;
  /** Small count on the right, e.g. how many rules are still unset. */
  badge?: number;
};

/**
 * The row of real pages that sits under a section header.
 *
 * Every tab is a route, not a piece of client state: the browser's back
 * button, a bookmark and a link in an e-mail all land on the same screen the
 * user was looking at. Which tab is lit is resolved with the same
 * most-specific-match rule the sidebar uses, so a deeper page inside a tab
 * still highlights the tab it belongs to instead of nothing at all.
 */
export function SectionTabs({
  tabs,
  className,
  ariaLabel,
}: {
  tabs: SectionTab[];
  className?: string;
  ariaLabel?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeHref = resolveActiveNavUrl(
    pathname,
    searchParams.toString(),
    tabs.map((tab) => tab.href),
  );

  return (
    <nav
      aria-label={ariaLabel ?? "Odjeljci"}
      className={cn(
        "flex gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.href === activeHref;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-background hover:text-foreground",
              active && "bg-background text-foreground shadow-sm",
            )}
          >
            {tab.icon && <tab.icon className="size-4 shrink-0" />}
            {tab.label}
            {tab.badge ? (
              <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                {tab.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
