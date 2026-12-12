"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { resolveActiveNavUrl } from "~/lib/admin/routes";
import { cn } from "~/lib/utils";

export type SectionTab = { label: string; href: string };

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
        "flex gap-1 overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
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
              "-mb-px shrink-0 whitespace-nowrap border-b-2 border-transparent px-3.5 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
              active && "border-primary font-medium text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
