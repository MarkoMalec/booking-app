"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp,
  ArrowRight,
  ChevronDown,
  Clock3,
  CornerDownLeft,
  History,
  Search,
  Sparkle,
  X,
} from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cn } from "~/lib/utils";
import {
  popularServiceNames,
  searchListings,
  searchServices,
  type PortalListingHit,
  type PortalServiceHit,
  type PortalSort,
} from "~/lib/portal/search";
import {
  PORTAL_BUSINESS_TYPES,
  PORTAL_TYPE_META,
  formatPortalDuration,
  formatPortalPrice,
  pluralHr,
  portalHref,
  type PortalBusinessType,
  type PortalService,
} from "~/lib/portal/types";
import { BusinessTypeIcon } from "./business-type";
import { CityPicker } from "./city-picker";
import { ListingCover } from "./listing-cover";
import { OpenStatus } from "./open-status";
import {
  usePortalSearch,
  type PortalSearchMode,
  type PortalSearchOpenOptions,
} from "./search-context";
import { useNow } from "./use-now";

const SORT_LABELS: Record<PortalSort, string> = {
  recommended: "Preporučeno",
  "price-asc": "Cijena: niža prvo",
  "price-desc": "Cijena: viša prvo",
  name: "Naziv A–Ž",
};

const RECENT_KEY = "sloth-portal-recent";
const MAX_RECENT = 5;

function readRecent(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function rememberQuery(query: string) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return;
  try {
    const next = [trimmed, ...readRecent().filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase())];
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next.slice(0, MAX_RECENT)));
  } catch {
    // Storage unavailable: recent searches are a convenience only.
  }
}

function forgetRecent() {
  try {
    window.localStorage.removeItem(RECENT_KEY);
  } catch {
    // ignore
  }
}

function bookHref(hit: { listing: PortalListingHit["listing"]; service: PortalService }) {
  return `${portalHref(hit.listing, { serviceIds: String(hit.service.id), step: "2" })}#usluge`;
}

type ActiveItem = { key: string; href: string; query: boolean };

export function PortalSearchDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: PortalSearchOpenOptions;
}) {
  const router = useRouter();
  const { index, city } = usePortalSearch();
  const now = useNow();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState(initial.query ?? "");
  const [mode, setMode] = useState<PortalSearchMode>(initial.mode ?? "places");
  const [type, setType] = useState<PortalBusinessType | null>(initial.type ?? null);
  const [openNow, setOpenNow] = useState(false);
  const [sort, setSort] = useState<PortalSort>("recommended");
  // The dialog remounts for every opening (keyed by session), so this reads
  // the latest list each time. Closed, it renders nothing, so the server's
  // empty list can't mismatch.
  const [recent, setRecent] = useState<string[]>(readRecent);

  const deferredQuery = useDeferredValue(query);
  const filters = useMemo(
    () => ({ query: deferredQuery, city, type, openNow, sort, now }),
    [deferredQuery, city, type, openNow, sort, now],
  );

  const listingHits = useMemo(() => searchListings(index.listings, filters), [index.listings, filters]);
  const serviceHits = useMemo(() => searchServices(index.listings, filters), [index.listings, filters]);

  const typeCounts = useMemo(() => {
    const counts = new Map<PortalBusinessType, number>();
    for (const listing of index.listings) {
      if (city && listing.city !== city) continue;
      counts.set(listing.type, (counts.get(listing.type) ?? 0) + 1);
    }
    return counts;
  }, [index.listings, city]);
  const visibleTypes = PORTAL_BUSINESS_TYPES.filter((value) => typeCounts.has(value));

  const suggestions = useMemo(() => popularServiceNames(index.listings, 8), [index.listings]);
  const hasQuery = deferredQuery.trim().length > 0;
  const filtersActive = type !== null || openNow || city !== null;

  // Keyboard-navigable items, in the order they are rendered.
  const items: ActiveItem[] = useMemo(() => {
    if (mode === "services") {
      return serviceHits.map((hit) => ({
        key: `s-${hit.listing.id}-${hit.service.id}`,
        href: bookHref(hit),
        query: true,
      }));
    }
    return listingHits.map((hit) => ({
      key: `l-${hit.listing.id}`,
      href: portalHref(hit.listing),
      query: hasQuery,
    }));
  }, [mode, serviceHits, listingHits, hasQuery]);

  // Keyboard selection belongs to one result set; any change of query, mode
  // or filter starts it over without an extra render.
  const resultSignature = [deferredQuery, mode, type, openNow, sort, city].join("|");
  const [selection, setSelection] = useState({ signature: resultSignature, index: -1 });
  const activeIndex = selection.signature === resultSignature ? selection.index : -1;
  const setActiveIndex = (update: (value: number) => number) =>
    setSelection({ signature: resultSignature, index: update(activeIndex) });

  useEffect(() => {
    if (activeIndex < 0) return;
    const element = listRef.current?.querySelector<HTMLElement>(`[data-search-index="${activeIndex}"]`);
    element?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const close = () => onOpenChange(false);

  const onNavigate = () => {
    rememberQuery(query);
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((value) => Math.min(items.length - 1, value + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((value) => Math.max(-1, value - 1));
    } else if (event.key === "Enter") {
      const target = items[activeIndex] ?? (items.length === 1 ? items[0] : undefined);
      if (target) {
        event.preventDefault();
        onNavigate();
        router.push(target.href);
      }
    }
  };

  const applyQuery = (value: string) => {
    setQuery(value);
    inputRef.current?.focus();
  };

  const clearFilters = () => {
    setType(null);
    setOpenNow(false);
    setQuery("");
    inputRef.current?.focus();
  };

  const resultCount = mode === "services" ? serviceHits.length : listingHits.length;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-sloth-ink/35 backdrop-blur-[6px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
          aria-describedby={undefined}
          className="portal-theme fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#fffdf8] text-sloth-ink shadow-[0_40px_120px_-30px_rgba(24,49,38,0.55)] duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 sm:inset-x-4 sm:bottom-auto sm:top-[5vh] sm:mx-auto sm:h-[min(88vh,880px)] sm:max-w-3xl sm:rounded-[2rem] sm:ring-1 sm:ring-sloth-ink/10"
        >
          <DialogPrimitive.Title className="sr-only">Pretraga salona i usluga</DialogPrimitive.Title>

          {/* ---------------- Header: city, input, mode, filters ---------------- */}
          <div className="border-b border-sloth-ink/[0.07] bg-[#fffdf8] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45">
                <span className="h-1.5 w-1.5 rounded-full bg-sloth-clay" aria-hidden="true" />
                Pronađi termin
              </span>
              <div className="flex items-center gap-1">
                <CityPicker size="sm" className="border border-sloth-ink/10 bg-white" />
                <DialogPrimitive.Close
                  className="grid h-9 w-9 place-items-center rounded-full text-sloth-ink/60 transition-colors hover:bg-sloth-ink/5 hover:text-sloth-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
                  aria-label="Zatvori pretragu"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>
            </div>

            <div className="mt-3 flex h-14 items-center gap-3 rounded-2xl bg-sloth-sand/70 px-4 ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-sloth-clay/50 focus-within:shadow-[0_12px_32px_-18px_rgba(216,111,61,0.6)]">
              <Search className="h-5 w-5 shrink-0 text-sloth-ink/60" aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder={mode === "services" ? "Npr. gel lak, fade, masaža leđa…" : "Salon, usluga ili adresa…"}
                className="h-full min-w-0 flex-1 bg-transparent text-base text-sloth-ink placeholder:text-sloth-ink/40 focus:outline-none sm:text-lg"
                aria-label="Pojam pretrage"
                role="combobox"
                aria-expanded="true"
                aria-controls="portal-search-results"
                aria-activedescendant={activeIndex >= 0 ? `portal-result-${activeIndex}` : undefined}
                autoComplete="off"
                enterKeyHint="search"
                spellCheck={false}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => applyQuery("")}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sloth-ink/10 text-sloth-ink/70 transition-colors hover:bg-sloth-ink/20"
                  aria-label="Očisti pojam"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Način pretrage"
              className="relative mt-3 grid grid-cols-2 rounded-full bg-sloth-sand/70 p-1 text-sm font-semibold"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-[0_4px_14px_-6px_rgba(24,49,38,0.35)] transition-transform duration-300 ease-out motion-reduce:transition-none",
                  mode === "services" && "translate-x-full",
                )}
              />
              {(["places", "services"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  onClick={() => setMode(value)}
                  className={cn(
                    "relative z-10 rounded-full py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay",
                    mode === value ? "text-sloth-ink" : "text-sloth-ink/50 hover:text-sloth-ink/75",
                  )}
                >
                  {value === "places" ? "Saloni" : "Usluge"}
                </button>
              ))}
            </div>

            {visibleTypes.length > 0 && (
              <div className="portal-scroller -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
                {visibleTypes.map((value) => {
                  const active = type === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setType(active ? null : value)}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay",
                        active
                          ? "border-sloth-ink bg-sloth-ink text-white"
                          : "border-sloth-ink/10 bg-white text-sloth-ink/75 hover:border-sloth-ink/25 hover:text-sloth-ink",
                      )}
                    >
                      <BusinessTypeIcon type={value} className={cn("h-4 w-4", active ? "text-sloth-sage" : "text-sloth-clay")} />
                      {PORTAL_TYPE_META[value].label}
                      <span className={cn("text-xs", active ? "text-white/60" : "text-sloth-ink/35")}>
                        {typeCounts.get(value)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="whitespace-nowrap text-sloth-ink/55" aria-live="polite">
                <span className="font-semibold text-sloth-ink">{resultCount}</span>{" "}
                {mode === "services"
                  ? pluralHr(resultCount, "usluga", "usluge", "usluga")
                  : pluralHr(resultCount, "salon", "salona", "salona")}
                {city ? ` · ${city}` : ""}
              </p>
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={openNow}
                  onClick={() => setOpenNow((value) => !value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay",
                    openNow
                      ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
                      : "border-sloth-ink/10 bg-white text-sloth-ink/70 hover:text-sloth-ink",
                  )}
                >
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Otvoreno sada
                </button>
                <label className="relative inline-flex items-center">
                  <span className="sr-only">Poredaj</span>
                  <ArrowDownUp className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-sloth-ink/60" aria-hidden="true" />
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value as PortalSort)}
                    className="appearance-none rounded-full border border-sloth-ink/10 bg-white py-1.5 pl-7 pr-7 text-xs font-semibold text-sloth-ink/75 focus:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
                  >
                    {(Object.keys(SORT_LABELS) as PortalSort[]).map((value) => (
                      <option key={value} value={value}>
                        {SORT_LABELS[value]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-sloth-ink/50" aria-hidden="true" />
                </label>
              </div>
            </div>
          </div>

          {/* ---------------- Results ---------------- */}
          <div
            ref={listRef}
            id="portal-search-results"
            role="listbox"
            aria-label="Rezultati pretrage"
            className="flex-1 overflow-y-auto overscroll-contain bg-sloth-cream/50 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6"
          >
            {!hasQuery && (recent.length > 0 || suggestions.length > 0) && (
              <div className="mb-5 space-y-4">
                {recent.length > 0 && (
                  <SuggestionRow
                    icon={<History className="h-3.5 w-3.5" aria-hidden="true" />}
                    title="Nedavno"
                    items={recent}
                    onPick={applyQuery}
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          forgetRecent();
                          setRecent([]);
                        }}
                        className="text-xs font-medium text-sloth-ink/45 underline-offset-2 hover:text-sloth-ink hover:underline"
                      >
                        Obriši
                      </button>
                    }
                  />
                )}
                {suggestions.length > 0 && (
                  <SuggestionRow
                    icon={<Sparkle className="h-3.5 w-3.5" aria-hidden="true" />}
                    title="Popularno"
                    items={suggestions}
                    onPick={(value) => {
                      setMode("services");
                      applyQuery(value);
                    }}
                  />
                )}
              </div>
            )}

            {mode === "places" ? (
              listingHits.length > 0 ? (
                <ul className="space-y-3">
                  {listingHits.map((hit, position) => (
                    <ListingResult
                      key={hit.listing.id}
                      hit={hit}
                      position={position}
                      active={activeIndex === position}
                      onNavigate={onNavigate}
                    />
                  ))}
                </ul>
              ) : (
                <EmptyResults query={deferredQuery} canClear={filtersActive || hasQuery} onClear={clearFilters} />
              )
            ) : !hasQuery ? (
              <ServicePrompt suggestions={suggestions} onPick={applyQuery} />
            ) : serviceHits.length > 0 ? (
              <ul className="overflow-hidden rounded-3xl bg-white ring-1 ring-sloth-ink/[0.06]">
                {serviceHits.map((hit, position) => (
                  <ServiceResult
                    key={`${hit.listing.id}-${hit.service.id}`}
                    hit={hit}
                    position={position}
                    active={activeIndex === position}
                    onNavigate={onNavigate}
                  />
                ))}
              </ul>
            ) : (
              <EmptyResults query={deferredQuery} canClear={filtersActive || hasQuery} onClear={clearFilters} />
            )}
          </div>

          <div className="hidden items-center gap-5 border-t border-sloth-ink/[0.07] bg-[#fffdf8] px-6 py-3 text-xs text-sloth-ink/45 sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> kretanje
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Kbd>
                <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
              </Kbd>
              otvori
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Kbd>esc</Kbd> zatvori
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-sloth-ink/15 bg-white px-1 font-sans text-[10px] font-semibold text-sloth-ink/60">
      {children}
    </kbd>
  );
}

function SuggestionRow({
  icon,
  title,
  items,
  onPick,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  items: string[];
  onPick: (value: string) => void;
  action?: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45">
          {icon}
          {title}
        </p>
        {action}
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onPick(item)}
            className="rounded-full border border-sloth-ink/10 bg-white px-3 py-1.5 text-sm text-sloth-ink/80 transition-colors hover:border-sloth-clay/40 hover:text-sloth-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

function ListingResult({
  hit,
  position,
  active,
  onNavigate,
}: {
  hit: PortalListingHit;
  position: number;
  active: boolean;
  onNavigate: () => void;
}) {
  const { listing, matchedServices } = hit;
  const [expanded, setExpanded] = useState(false);
  const preview = matchedServices.length ? matchedServices.slice(0, 3) : expanded ? listing.services.slice(0, 5) : [];
  const meta = PORTAL_TYPE_META[listing.type];

  return (
    <li
      id={`portal-result-${position}`}
      role="option"
      aria-selected={active}
      data-search-index={position}
      className={cn(
        "group overflow-hidden rounded-3xl bg-white ring-1 transition-all",
        active
          ? "shadow-[0_18px_40px_-24px_rgba(24,49,38,0.45)] ring-sloth-clay/60"
          : "ring-sloth-ink/[0.06] hover:shadow-[0_18px_40px_-28px_rgba(24,49,38,0.45)] hover:ring-sloth-ink/15",
      )}
    >
      <Link href={portalHref(listing)} onClick={onNavigate} className="flex gap-4 p-3 focus-visible:outline-none sm:p-4">
        <ListingCover
          name={listing.name}
          type={listing.type}
          logoUrl={listing.logoUrl}
          className="h-20 w-20 shrink-0 rounded-2xl sm:h-24 sm:w-24"
          logoClassName="h-11 w-11 rounded-xl text-sm sm:h-12 sm:w-12"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-[-0.02em] text-sloth-ink">
                {listing.name}
                {listing.locationName && (
                  <span className="font-normal text-sloth-ink/50"> · {listing.locationName}</span>
                )}
              </p>
              <p className="truncate text-sm text-sloth-ink/55">
                {[listing.address, listing.city].filter(Boolean).join(", ") || meta.heading}
              </p>
            </div>
            {listing.minPrice !== null && (
              <p className="shrink-0 text-right leading-tight">
                <span className="block text-[11px] text-sloth-ink/45">od</span>
                <span className="text-base font-semibold text-sloth-ink">
                  {formatPortalPrice(listing.minPrice, listing.currency)}
                </span>
              </p>
            )}
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-sloth-sand px-2 py-0.5 text-[11px] font-semibold text-sloth-ink/70">
              <BusinessTypeIcon type={listing.type} className="h-3 w-3 text-sloth-clay" />
              {meta.label}
            </span>
            <OpenStatus hours={listing.hours} timezone={listing.timezone} closures={listing.closures} />
            <span className="text-xs text-sloth-ink/45">
              {listing.serviceCount} {pluralHr(listing.serviceCount, "usluga", "usluge", "usluga")}
            </span>
          </div>
        </div>
      </Link>

      {preview.length > 0 && (
        <ul className="border-t border-dashed border-sloth-ink/10 px-3 py-1.5 sm:px-4">
          {preview.map((service) => (
            <li key={service.id} className="flex items-center gap-3 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-sloth-ink">{service.name}</p>
                <p className="text-xs text-sloth-ink/45">{formatPortalDuration(service.duration)}</p>
              </div>
              <span className="text-sm font-semibold text-sloth-ink">
                {formatPortalPrice(service.price, listing.currency)}
              </span>
              <Link
                href={bookHref({ listing, service })}
                onClick={onNavigate}
                className="rounded-full bg-sloth-ink px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sloth-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
              >
                Rezerviraj
              </Link>
            </li>
          ))}
        </ul>
      )}

      {matchedServices.length === 0 && listing.services.length > 0 && (
        <div className="flex items-center justify-between border-t border-sloth-ink/[0.06] px-3 py-2 sm:px-4">
          <p className="truncate text-xs text-sloth-ink/45">
            {listing.categories.slice(0, 3).join(" · ") || `${listing.serviceCount} usluga`}
          </p>
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-sloth-ink/70 transition-colors hover:bg-sloth-sand hover:text-sloth-ink"
          >
            {expanded ? "Sakrij usluge" : "Usluge"}
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")} aria-hidden="true" />
          </button>
        </div>
      )}
      {matchedServices.length > 3 && (
        <Link
          href={portalHref(listing)}
          onClick={onNavigate}
          className="flex items-center justify-center gap-1 border-t border-sloth-ink/[0.06] py-2 text-xs font-semibold text-sloth-ink/60 hover:text-sloth-ink"
        >
          Još {matchedServices.length - 3} {pluralHr(matchedServices.length - 3, "usluga", "usluge", "usluga")}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

function ServiceResult({
  hit,
  position,
  active,
  onNavigate,
}: {
  hit: PortalServiceHit;
  position: number;
  active: boolean;
  onNavigate: () => void;
}) {
  const { listing, service } = hit;
  return (
    <li
      id={`portal-result-${position}`}
      role="option"
      aria-selected={active}
      data-search-index={position}
      className={cn(
        "border-b border-sloth-ink/[0.06] last:border-0",
        active && "bg-sloth-sand/60",
      )}
    >
      <Link
        href={bookHref(hit)}
        onClick={onNavigate}
        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sloth-sand/40 focus-visible:outline-none"
      >
        <ListingCover
          name={listing.name}
          type={listing.type}
          logoUrl={listing.logoUrl}
          className="h-12 w-12 shrink-0 rounded-xl"
          logoClassName="h-8 w-8 rounded-lg text-[11px]"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-sloth-ink">{service.name}</p>
          <p className="truncate text-xs text-sloth-ink/50">
            {listing.name}
            {listing.city ? ` · ${listing.city}` : ""} · {formatPortalDuration(service.duration)}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold text-sloth-ink">
          {formatPortalPrice(service.price, listing.currency)}
        </span>
        <span className="hidden shrink-0 rounded-full bg-sloth-ink px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex">
          Rezerviraj
        </span>
      </Link>
    </li>
  );
}

function ServicePrompt({
  suggestions,
  onPick,
}: {
  suggestions: string[];
  onPick: (value: string) => void;
}) {
  return (
    <div className="mx-auto max-w-sm py-8 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-sloth-clay ring-1 ring-sloth-ink/[0.06]">
        <Search className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-lg font-semibold tracking-[-0.02em]">Koju uslugu tražite?</p>
      <p className="mt-1 text-sm text-sloth-ink/55">
        Usporedite istu uslugu u svim salonima — po cijeni i trajanju — i rezervirajte u dva klika.
      </p>
      {suggestions.length === 0 && (
        <button
          type="button"
          onClick={() => onPick("manikura")}
          className="mt-4 text-sm font-semibold text-sloth-clay"
        >
          Probajte „manikura”
        </button>
      )}
    </div>
  );
}

function EmptyResults({
  query,
  canClear,
  onClear,
}: {
  query: string;
  canClear: boolean;
  onClear: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center py-8 text-center">
      <Image
        src="/assets/sloth-poses/sloth-waving.png"
        alt=""
        width={128}
        height={128}
        className="h-32 w-32 object-contain"
      />
      <p className="mt-4 text-lg font-semibold tracking-[-0.02em]">
        {query.trim() ? `Ništa za „${query.trim()}”` : "Ovdje još nema salona"}
      </p>
      <p className="mt-1 text-sm text-sloth-ink/55">
        {canClear
          ? "Probajte kraći pojam, drugi grad ili uklonite filtere."
          : "Saloni se svakodnevno pridružuju — navratite uskoro."}
      </p>
      {canClear && (
        <button
          type="button"
          onClick={onClear}
          className="mt-5 rounded-full bg-sloth-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sloth-clay"
        >
          Očisti pretragu
        </button>
      )}
    </div>
  );
}
