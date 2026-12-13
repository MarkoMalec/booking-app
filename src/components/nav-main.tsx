"use client";

import Link from "next/link";
import { type LucideIcon } from "lucide-react";

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "~/components/ui/sidebar";

export type NavItem = {
  /** Registry id, see `ADMIN_DESTINATIONS`. */
  id: string;
  title: string;
  shortTitle?: string;
  url: string;
  icon: LucideIcon;
  /** Small count shown on the right, e.g. how many clients are waiting. */
  badge?: number;
};

export function NavMain({
  items,
  activeUrl,
  label = "Navigacija",
}: {
  label?: string;
  /**
   * The one entry the current page belongs to, resolved across every group by
   * `resolveActiveNavUrl`. Each group only knows its own items, so it cannot
   * work this out for itself without lighting up ancestors in other groups.
   */
  activeUrl?: string | null;
  items: NavItem[];
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton tooltip={item.title} isActive={item.url === activeUrl} render={<Link href={item.url} />}>
              <item.icon />
              <span>{item.title}</span>
            </SidebarMenuButton>
            {item.badge ? (
              <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
            ) : null}
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
