"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import type { NavItem } from "~/components/nav-main";
import { useSidebar } from "~/components/ui/sidebar";
import { cn } from "~/lib/utils";

const tabClass =
  "relative flex h-13 w-full items-center justify-center rounded-full outline-none transition-[scale] duration-200 select-none active:scale-[0.9] focus-visible:ring-2 focus-visible:ring-sidebar-ring";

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
  const pathname = usePathname();
  // The pill moves on tap, not when the next page arrives. Remembering which
  // page it was tapped from lets the real route take over once it changes.
  const [tap, setTap] = useState<{ from: string | null; to: string }>();
  // Pages outside the registry (the setup guide) fall back to the overview,
  // the ancestor of everything; on the island they belong under "Više".
  const overview = tabs.find((tab) => tab.id === "overview")?.url;
  const current =
    tap?.from === activeUrl
      ? tap.to
      : activeUrl === overview && pathname !== overview
        ? null
        : activeUrl;
  const onMore = openMobile || !tabs.some((tab) => tab.url === current);

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="Glavna navigacija"
        className="mobile-island pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-(--island-bottom) transition-[translate] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:hidden"
      >
        <ul className="pointer-events-auto flex w-full max-w-[23rem] rounded-full bg-sidebar/90 p-1 text-sidebar-foreground shadow-[0_16px_36px_-12px_rgba(10,24,18,0.55),inset_0_1px_0_rgba(255,255,255,0.07)] ring-1 ring-sidebar-foreground/[0.08] backdrop-blur-xl backdrop-saturate-150">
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
              onClick={() => {
                setTap(undefined);
                setOpenMobile(true);
              }}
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
          className="absolute inset-0 rounded-full bg-sidebar-foreground/[0.12]"
          transition={{ type: "spring", bounce: 0.2, duration: 0.45 }}
        />
      )}
      <span
        className={cn(
          "relative flex min-w-0 flex-col items-center gap-px text-[10.5px] leading-[1.2] font-medium tracking-[0.01em] transition-colors duration-200",
          active ? "text-sidebar-foreground" : "text-sidebar-foreground/55",
        )}
      >
        <motion.span
          animate={{ scale: active ? 1.08 : 1, y: active ? -0.5 : 0 }}
          transition={{ type: "spring", bounce: 0.45, duration: 0.4 }}
          className={cn("relative", active && "text-sidebar-accent")}
        >
          <Icon className="size-5" strokeWidth={active ? 2.2 : 1.8} />
          {(badge ?? dot) ? (
            <span
              className={cn(
                "absolute -top-1 left-[calc(100%-0.4rem)] flex items-center justify-center rounded-full bg-sidebar-accent text-[9.5px] font-semibold text-sidebar-accent-foreground ring-2 ring-sidebar",
                badge ? "h-4 min-w-4 px-1" : "size-2.5",
              )}
            >
              {badge ?? <span className="sr-only">Novo</span>}
            </span>
          ) : null}
        </motion.span>
        <span className="max-w-full truncate px-1">{label}</span>
      </span>
    </>
  );
}
