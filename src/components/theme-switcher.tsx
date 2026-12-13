"use client";

import { Moon } from "lucide-react";
import { useTheme } from "next-themes";

import { DropdownMenuItem } from "./ui/dropdown-menu";
import { Switch } from "./ui/switch";

/**
 * "Tamna tema" as one menu row; the whole row toggles. It reads
 * `resolvedTheme`, the theme actually on screen: `theme` is "system" for
 * most people, which made the switch show light on a dark phone and the
 * first tap do nothing.
 */
export function ThemeMenuItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <DropdownMenuItem
      closeOnClick={false}
      role="menuitemcheckbox"
      aria-checked={dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Moon />
      <span className="flex-1">Tamna tema</span>
      {/* Only a picture of the state: the row is the control. */}
      <Switch
        checked={dark}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none"
      />
    </DropdownMenuItem>
  );
}
