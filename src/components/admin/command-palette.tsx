"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Building2, MapPin, Search } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "~/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "~/components/ui/dialog";
import { useSidebar } from "~/components/ui/sidebar";
import { cn } from "~/lib/utils";
import { visibleNavGroups, type NavCapabilities } from "~/lib/admin/navigation";

type PaletteContext = { open: () => void };
const CommandPaletteContext = createContext<PaletteContext | null>(null);

type LocationOption = { id: string; name: string; slug: string };

/**
 * Everything in the dashboard, one keystroke away.
 *
 * A sidebar is a good map and a poor index: five groups deep, "koliko prije
 * termina se još smije rezervirati" is three clicks and a guess away. The
 * palette searches the same registry the sidebar renders, including old names
 * for screens that have since been renamed, and it can switch location without
 * leaving the page you are on.
 */
export function CommandPaletteProvider({
  businessSlug,
  locations,
  canUseAllLocations,
  capabilities,
  children,
}: {
  businessSlug: string;
  locations: LocationOption[];
  canUseAllLocations: boolean;
  capabilities: NavCapabilities;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k") return;
      if (!event.metaKey && !event.ctrlKey) return;
      event.preventDefault();
      setOpen((current) => !current);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = useMemo(() => ({ open: () => setOpen(true) }), []);

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        businessSlug={businessSlug}
        locations={locations}
        canUseAllLocations={canUseAllLocations}
        capabilities={capabilities}
      />
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette() {
  const context = useContext(CommandPaletteContext);
  if (!context) {
    throw new Error(
      "useCommandPalette must be used inside CommandPaletteProvider",
    );
  }
  return context;
}

function CommandPalette({
  open,
  onOpenChange,
  businessSlug,
  locations,
  canUseAllLocations,
  capabilities,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessSlug: string;
  locations: LocationOption[];
  canUseAllLocations: boolean;
  capabilities: NavCapabilities;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const activeLocationSlug = segments[2] ?? "all";
  const suffix = segments.slice(3).join("/");
  const base = `/admin/${encodeURIComponent(businessSlug)}/${encodeURIComponent(activeLocationSlug)}`;
  const groups = visibleNavGroups(capabilities);

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-palette=""
        className="overflow-hidden p-0 sm:max-w-2xl [&>button[type='button']]:hidden"
      >
        <DialogTitle className="sr-only">Brza navigacija</DialogTitle>
        <Command
          // Names, descriptions and old names all count as a match, so both
          // "cjenik" and "usluge" find the service catalogue.
          className="**:[[cmdk-group-heading]]:px-3 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-input-wrapper]]:h-12"
        >
          <CommandInput placeholder="Pretražite stranice i lokacije…" />
          <CommandList className="max-h-[60vh] max-sm:max-h-[45dvh]">
            <CommandEmpty>Ništa ne odgovara toj pretrazi.</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.id} heading={group.label}>
                {group.destinations.flatMap((destination) => {
                  const rows = [
                    <CommandItem
                      key={destination.id}
                      value={[
                        destination.label,
                        destination.description,
                        ...(destination.keywords ?? []),
                      ].join(" ")}
                      onSelect={() =>
                        go(
                          destination.path
                            ? `${base}/${destination.path}`
                            : base,
                        )
                      }
                    >
                      <destination.icon className="mr-2 size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0">
                        <span className="block truncate">
                          {destination.label}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {destination.description}
                        </span>
                      </span>
                    </CommandItem>,
                  ];
                  // Sub-pages are listed flat and prefixed with their parent:
                  // somebody hunting "otkazivanje" should not have to know it
                  // lives under the location settings to find it.
                  for (const child of destination.children ?? []) {
                    rows.push(
                      <CommandItem
                        key={child.id}
                        value={[
                          destination.label,
                          child.label,
                          child.description,
                          ...(child.keywords ?? []),
                        ].join(" ")}
                        onSelect={() => go(`${base}/${child.path}`)}
                      >
                        <child.icon className="mr-2 size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0">
                          <span className="block truncate">
                            <span className="text-muted-foreground">
                              {destination.label} ·{" "}
                            </span>
                            {child.label}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {child.description}
                          </span>
                        </span>
                      </CommandItem>,
                    );
                  }
                  return rows;
                })}
              </CommandGroup>
            ))}

            {(locations.length > 1 || canUseAllLocations) && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Prebaci lokaciju">
                  {canUseAllLocations && (
                    <CommandItem
                      value="sve lokacije all"
                      onSelect={() =>
                        go(
                          `/admin/${encodeURIComponent(businessSlug)}/all${suffix ? `/${suffix}` : ""}`,
                        )
                      }
                    >
                      <Building2 className="mr-2 size-4 shrink-0 text-muted-foreground" />
                      Sve lokacije
                      {activeLocationSlug === "all" && (
                        <CommandShortcut>trenutačno</CommandShortcut>
                      )}
                    </CommandItem>
                  )}
                  {locations.map((location) => (
                    <CommandItem
                      key={location.id}
                      value={`lokacija ${location.name}`}
                      onSelect={() =>
                        go(
                          `/admin/${encodeURIComponent(businessSlug)}/${encodeURIComponent(location.slug)}${suffix ? `/${suffix}` : ""}`,
                        )
                      }
                    >
                      <MapPin className="mr-2 size-4 shrink-0 text-muted-foreground" />
                      {location.name}
                      {activeLocationSlug === location.slug && (
                        <CommandShortcut>trenutačno</CommandShortcut>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

/** Phones: the same search as one round icon in the top bar. */
export function CommandPaletteIconTrigger({
  className,
}: {
  className?: string;
}) {
  const { open } = useCommandPalette();
  return (
    <button
      type="button"
      onClick={open}
      aria-label="Pretraži"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/80 transition-[background-color,scale] outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-90 active:bg-foreground/10",
        className,
      )}
    >
      <Search className="size-[1.15rem]" />
    </button>
  );
}

/** The visible half of the shortcut, for anyone who never learns ⌘K. */
export function CommandPaletteTrigger() {
  const { open } = useCommandPalette();
  const { setOpenMobile } = useSidebar();
  // The server cannot know which keyboard is on the other end, so it renders
  // the Windows label and the client corrects it on hydration.
  const isMac = useSyncExternalStore(
    () => () => undefined,
    () => /mac/i.test(navigator.platform),
    () => false,
  );
  const shortcut = isMac ? "⌘K" : "Ctrl K";

  return (
    <button
      type="button"
      onClick={() => {
        setOpenMobile(false);
        open();
      }}
      // Quiet field in the sidebar's own colours; icon and text line up with
      // the nav items below (same padding, gap and icon size). Phones search
      // from the app bar instead.
      className="group/search flex h-9 w-full items-center max-lg:hidden gap-2 rounded-md bg-sidebar-foreground/[0.06] px-2 text-sm text-sidebar-foreground/60 ring-1 ring-sidebar-foreground/10 transition-colors outline-none ring-inset hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      <Search className="size-4 shrink-0" />
      <span className="flex-1 truncate text-left">Pretraži…</span>
      <kbd className="pointer-events-none rounded-sm bg-sidebar-foreground/10 px-1.5 py-0.5 font-sans text-[10px] font-medium text-sidebar-foreground/60 transition-colors group-hover/search:text-sidebar-foreground/80">
        {shortcut}
      </kbd>
    </button>
  );
}
