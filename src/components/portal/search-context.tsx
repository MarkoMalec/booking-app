"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { PortalBusinessType, PortalIndex } from "~/lib/portal/types";
import { PortalSearchDialog } from "./search-dialog";

export type PortalSearchMode = "places" | "services";

export type PortalSearchOpenOptions = {
  query?: string;
  type?: PortalBusinessType | null;
  mode?: PortalSearchMode;
};

type PortalSearchContextValue = {
  index: PortalIndex;
  city: string | null;
  setCity: (city: string | null) => void;
  openSearch: (options?: PortalSearchOpenOptions) => void;
};

const PortalSearchContext = createContext<PortalSearchContextValue | null>(null);

const CITY_STORAGE_KEY = "sloth-portal-city";
const cityListeners = new Set<() => void>();

function readStoredCity() {
  try {
    return window.localStorage.getItem(CITY_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeCity(city: string | null) {
  try {
    if (city) window.localStorage.setItem(CITY_STORAGE_KEY, city);
    else window.localStorage.removeItem(CITY_STORAGE_KEY);
  } catch {
    // Private mode or blocked storage: the choice just won't be remembered.
  }
  cityListeners.forEach((notify) => notify());
}

/** Follows this tab's choices and other tabs' via the `storage` event. */
function subscribeCity(listener: () => void) {
  cityListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CITY_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    cityListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Owns the portal's search state and its single modal.
 *
 * Mount it once around any page that shows a `PortalSearchBar`,
 * `PortalCategoryTiles` or `PortalListingRail` — on the server use
 * `PortalSearchRoot`, which loads the cached index for you. Every trigger
 * inside opens the same dialog, so search behaves identically everywhere.
 * `⌘K` / `Ctrl+K` and `/` open it from the keyboard.
 */
export function PortalSearchProvider({
  index,
  children,
}: {
  index: PortalIndex;
  children: ReactNode;
}) {
  const storedCity = useSyncExternalStore(subscribeCity, readStoredCity, () => null);
  // A remembered city that no longer has listings falls back to "all".
  const city =
    storedCity && index.cities.some((entry) => entry.name === storedCity)
      ? storedCity
      : null;
  const [open, setOpen] = useState(false);
  const [openOptions, setOpenOptions] = useState<PortalSearchOpenOptions>({});
  const [session, setSession] = useState(0);

  const setCity = useCallback((next: string | null) => storeCity(next), []);

  const openSearch = useCallback((options: PortalSearchOpenOptions = {}) => {
    setOpenOptions(options);
    setSession((value) => value + 1);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable === true ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSearch]);

  const value = useMemo(
    () => ({ index, city, setCity, openSearch }),
    [index, city, setCity, openSearch],
  );

  return (
    <PortalSearchContext.Provider value={value}>
      {children}
      <PortalSearchDialog
        key={session}
        open={open}
        onOpenChange={setOpen}
        initial={openOptions}
      />
    </PortalSearchContext.Provider>
  );
}

export function usePortalSearch() {
  const context = useContext(PortalSearchContext);
  if (!context) {
    throw new Error(
      "usePortalSearch must be used inside <PortalSearchProvider> (or <PortalSearchRoot>).",
    );
  }
  return context;
}
