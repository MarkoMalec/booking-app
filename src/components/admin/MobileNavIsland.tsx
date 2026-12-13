"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import type { NavItem } from "~/components/nav-main";
import { useSidebar } from "~/components/ui/sidebar";
import { cn } from "~/lib/utils";

const tabClass =
  "relative flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-[1.4rem] text-[11px] font-medium leading-none outline-none transition-[color,scale] duration-200 select-none active:scale-[0.92] focus-visible:ring-2 focus-visible:ring-sidebar-ring";

/**
 * The phone app's main navigation: a floating island of the daily tabs plus
 * "Više", which opens the full menu as a bottom sheet. Below `lg` only; on
 * desktop the sidebar does this job.
 */
export function MobileNavIsland({
  tabs,
  activeUrl,
  moreBadge,
}: {
  tabs: NavItem[];
  activeUrl: string | null;
  /** Something behind "Više" wants attention (a badge, the setup guide). */
  moreBadge: boolean;
}) {
  const { openMobile, setOpenMobile } = useSidebar();
  // The pill moves on tap, not when the next page arrives. Remembering which
  // page it was tapped from lets the real route take over once it changes.
  const [tap, setTap] = useState<{ from: string | null; to: string }>();
  const current = tap?.from === activeUrl ? tap.to : activeUrl;
  const onMore = openMobile || !tabs.some((tab) => tab.url === current);

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="Glavna navigacija"
        className="mobile-island pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[translate] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:hidden"
      >
        <ul className="pointer-events-auto flex w-full max-w-md gap-1 rounded-[1.75rem] bg-sidebar/92 p-1.5 text-sidebar-foreground shadow-[0_18px_40px_-14px_rgba(10,24,18,0.6)] ring-1 ring-sidebar-foreground/10 backdrop-blur-xl backdrop-saturate-150">
          {tabs.map((tab) => (
            <li key={tab.id} className="flex-1">
              <Link
                href={tab.url}
                aria-current={tab.url === activeUrl ? "page" : undefined}
                onClick={() => setTap({ from: activeUrl, to: tab.url })}
                className={tabClass}
              >
                <Tab
                  icon={tab.icon}
                  label={tab.shortTitle ?? tab.title}
                  active={!onMore && tab.url === current}
                  badge={tab.badge}
                />
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openMobile}
              onClick={() => setOpenMobile(true)}
              className={tabClass}
            >
              <Tab
                icon={LayoutGrid}
                label="Više"
                active={onMore}
                dot={moreBadge}
              />
            </button>
          </li>
        </ul>
      </nav>
    </MotionConfig>
  );
}

function Tab({
  icon: Icon,
  label,
  active,
  badge,
  dot,
}: {
  icon: NavItem["icon"];
  label: string;
  active: boolean;
  badge?: number;
  dot?: boolean;
}) {
  return (
    <>
      {active && (
        <motion.span
          layoutId="mobile-island-pill"
          className="absolute inset-0 rounded-[1.4rem] bg-sidebar-accent"
          transition={{ type: "spring", bounce: 0.22, duration: 0.5 }}
        />
      )}
      <span
        className={cn(
          "relative flex flex-col items-center gap-1 transition-colors",
          active
            ? "text-sidebar-accent-foreground"
            : "text-sidebar-foreground/65",
        )}
      >
        <Icon className="size-[1.35rem]" strokeWidth={active ? 2.25 : 1.75} />
        <span className="max-w-full truncate px-0.5">{label}</span>
      </span>
      {(badge ?? dot) ? (
        <span
          className={cn(
            "absolute top-1.5 left-[calc(50%+0.35rem)] flex items-center justify-center rounded-full bg-sidebar-primary text-[10px] font-semibold text-sidebar-primary-foreground ring-2 ring-sidebar",
            badge ? "h-4 min-w-4 px-1" : "size-2.5",
          )}
        >
          {badge ?? <span className="sr-only">Novo</span>}
        </span>
      ) : null}
    </>
  );
}
