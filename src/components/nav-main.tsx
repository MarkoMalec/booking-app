"use client";

import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "~/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "~/components/ui/sidebar";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  isActive?: boolean;
  /** Small count shown on the right, e.g. how many clients are waiting. */
  badge?: number;
  /** Filtered views of this entry, never unrelated sub-pages. */
  items?: { title: string; url: string }[];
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
        {items.map((item) => {
          const childIsActive = item.items?.some(
            (subItem) => subItem.url === activeUrl,
          );
          // A parent is active when it is the match itself, or when the match
          // is one of its own children -- never merely because it shares a
          // prefix with some unrelated deeper page.
          const itemIsActive = item.url === activeUrl || Boolean(childIsActive);

          return (
            <Collapsible
              key={item.title}
              asChild
              defaultOpen={
                Boolean(item.isActive) || Boolean(childIsActive) || itemIsActive
              }
            >
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip={item.title}
                  isActive={itemIsActive}
                >
                  <Link href={item.url}>
                    <item.icon />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
                {item.badge ? (
                  <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                ) : null}
                {item.items?.length ? (
                  <>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuAction className="data-[state=open]:rotate-90">
                        <ChevronRight />
                        <span className="sr-only">Toggle</span>
                      </SidebarMenuAction>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {item.items?.map((subItem) => (
                          <SidebarMenuSubItem key={subItem.title}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={subItem.url === activeUrl}
                            >
                              <Link href={subItem.url}>
                                <span>{subItem.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </>
                ) : null}
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
