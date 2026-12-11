"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Switch } from "./ui/switch";

export function ThemeSwitcher() {
  const { setTheme, theme } = useTheme();

  return (
    <Switch
      aria-label="Tamna tema"
      checked={theme === "dark"}
      // "system" resolves to whichever the device is; flipping the switch from
      // it means "I want the other one", and dark is the one worth asking for.
      onCheckedChange={() => setTheme(theme === "dark" ? "light" : "dark")}
    >
      {theme === "dark" ? (
        <Moon
          className="rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-100"
          size={10}
        />
      ) : (
        <Sun
          className="rotate-90 scale-100 transition-all dark:rotate-0 dark:scale-100"
          size={10}
        />
      )}
    </Switch>
  );
}
