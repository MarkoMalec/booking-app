"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight } from "lucide-react";
import { resolveActiveNavUrl } from "~/lib/admin/routes";
import { cn } from "~/lib/utils";

export type SettingsNavLink = { label: string; href: string; meta?: string };
export type SettingsNavLocation = {
  name: string;
  /** Opens the location's settings; its own pages are listed under it. */
  href: string;
  pages: SettingsNavLink[];
};
export type SettingsNavGroup = {
  label: string;
  links: SettingsNavLink[];
  /** Only the Lokacije group: each location expands into its own pages. */
  locations?: SettingsNavLocation[];
};

// Same look as the sidebar's own menu buttons: this menu lives in the sidebar.
const itemClass =
  "flex min-h-9 items-center justify-between gap-2 rounded-md px-2.5 text-sm text-sidebar-foreground outline-hidden ring-sidebar-ring transition-[background-color,color,transform] duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:scale-[0.97] motion-reduce:transition-none";
const activeClass =
  "bg-sidebar-accent font-medium text-sidebar-accent-foreground";

/** The settings area's own menu: the only navigation for settings. */
export function SettingsNav({
  home,
  groups,
}: {
  home: SettingsNavLink;
  groups: SettingsNavGroup[];
}) {
  const pathname = usePathname();
  const pages = groups.flatMap((group) => [
    ...group.links,
    ...(group.locations ?? []).flatMap((location) => location.pages),
  ]);
  const active = resolveActiveNavUrl(pathname, "", [
    home.href,
    ...pages.map((page) => page.href),
  ]);

  const link = (item: SettingsNavLink, nested = false) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={item.href === active ? "page" : undefined}
      className={cn(
        itemClass,
        nested && "pl-6 text-[13px]",
        item.href === active && activeClass,
      )}
    >
      <span className="truncate">{item.label}</span>
      {item.meta && (
        <span
          className={cn(
            "text-xs",
            item.href !== active && "text-sidebar-foreground/70",
          )}
        >
          {item.meta}
        </span>
      )}
    </Link>
  );

  return (
    <nav aria-label="Postavke" className="flex flex-col gap-5">
      {link(home)}
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1 px-2.5 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/70">
            {group.label}
          </p>
          {group.links.map((item) => link(item))}
          {group.locations?.map((location) => {
            const open = location.pages.some((page) => page.href === active);
            const Chevron = open ? ChevronDown : ChevronRight;
            return (
              <div key={location.href}>
                <Link
                  href={location.href}
                  aria-expanded={open}
                  className={itemClass}
                >
                  <span className="truncate">{location.name}</span>
                  <Chevron
                    className="size-4 text-sidebar-foreground/70"
                    aria-hidden="true"
                  />
                </Link>
                {open && location.pages.map((page) => link(page, true))}
              </div>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
