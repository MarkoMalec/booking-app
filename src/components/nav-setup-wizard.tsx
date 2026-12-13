"use client";

import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "~/components/ui/sidebar";
import { cn } from "~/lib/utils";

/**
 * The setup guide's own place in the sidebar.
 *
 * Deliberately not part of any nav group and deliberately not styled like one:
 * it sits above everything, wears the ember accent, and carries the mascot, so
 * a first-time owner staring at a dozen unfamiliar entries has one obvious
 * place to start. It disappears the moment the guide is finished or switched
 * off, and nothing else in the sidebar shifts when it does.
 */
export function NavSetupWizard({
  href,
  isActive,
  requiredRemaining,
  resolvedTasks,
  totalTasks,
}: {
  href: string;
  isActive: boolean;
  /** Required steps still open; 0 means the guide is only waiting on "Završi". */
  requiredRemaining: number;
  resolvedTasks: number;
  totalTasks: number;
}) {
  const percent = Math.round((resolvedTasks / Math.max(totalTasks, 1)) * 100);

  /*
   * The badge and the progress fill swap colours when the entry is selected.
   *
   * At rest they are ember on a forest-green wash. Selected paints the whole
   * button ember, so ember-on-ember would erase both -- they take the deep
   * brand green instead, which is the very colour the button already uses for
   * its own text on that background and so is legible by construction.
   *
   * The track stays that same green either way: against ember it reads as a
   * groove, and against the resting wash it is what separates the filled part
   * from the empty one (a light track put those at 2:1, under the 3:1 WCAG
   * asks of a non-text indicator).
   *
   * No per-theme branch is needed. `--sidebar-accent` and its foreground hold
   * identical values in light and dark -- the sidebar is dark forest in both --
   * so only `--sidebar-background` shifts beneath, and every pair below clears
   * 3:1 against either one.
   */
  const progressTrack = "bg-[hsl(var(--sidebar-accent-foreground))]/25";
  const progressFill = isActive
    ? "bg-[hsl(var(--sidebar-accent-foreground))]"
    : "bg-[hsl(var(--sidebar-accent))]";
  const badge = isActive
    ? "bg-[hsl(var(--sidebar-accent-foreground))] text-sidebar-foreground"
    : "bg-[hsl(var(--sidebar-accent))] text-[hsl(var(--sidebar-accent-foreground))]";

  return (
    <SidebarGroup className="pb-0">
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton tooltip="Vodič za postavljanje" isActive={isActive} className={cn(
                                "h-auto gap-3 rounded-xl border py-2.5 transition-colors",
                                "border-[hsl(var(--sidebar-accent))]/40",
                                "hover:bg-[hsl(var(--sidebar-accent))]/20 hover:text-sidebar-foreground",
                                "data-[active=true]:bg-[hsl(var(--sidebar-accent))] data-[active=true]:text-[hsl(var(--sidebar-accent-foreground))]",
                                "group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-1.5!",
                              )} render={<Link href={href} />}>
                                <Image
                                  src="/assets/sloth-poses/sloth-wizard.png"
                                  alt=""
                                  aria-hidden
                                  width={80}
                                  height={80}
                                  className="size-7! shrink-0 select-none object-contain"
                                />
                                <span className="flex min-w-0 flex-1 flex-col gap-1 whitespace-normal group-data-[collapsible=icon]:hidden">
                                  <span className="flex items-center gap-2">
                                    <span className="truncate font-semibold">
                                      Vodič za postavljanje
                                    </span>
                                    {requiredRemaining > 0 ? (
                                      <span
                                        className={cn(
                                          "ml-auto shrink-0 rounded-full px-1.5 text-xs font-bold tabular-nums group-data-[collapsible=icon]:hidden",
                                          badge,
                                        )}
                                      >
                                        {requiredRemaining}
                                      </span>
                                    ) : (
                                      <Check
                                        className="ml-auto size-4! shrink-0 group-data-[collapsible=icon]:hidden"
                                        strokeWidth={3}
                                      />
                                    )}
                                  </span>
                                  <span className="flex items-center gap-2 group-data-[collapsible=icon]:hidden">
                                    <span
                                      className={cn(
                                        "h-1.5 flex-1 overflow-hidden rounded-full",
                                        progressTrack,
                                      )}
                                      role="progressbar"
                                      aria-valuenow={percent}
                                      aria-valuemin={0}
                                      aria-valuemax={100}
                                      aria-label="Napredak postavljanja"
                                    >
                                      <span
                                        className={cn(
                                          "block h-full rounded-full transition-[width] duration-500",
                                          progressFill,
                                        )}
                                        style={{ width: `${Math.max(percent, 4)}%` }}
                                      />
                                    </span>
                                    <span className="shrink-0 text-[11px] tabular-nums opacity-75">
                                      {resolvedTasks}/{totalTasks}
                                    </span>
                                  </span>
                                </span>
                              </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}
