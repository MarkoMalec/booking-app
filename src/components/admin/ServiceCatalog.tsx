"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  LoaderCircle,
  MapPin,
  Palette,
  Pencil,
  Plus,
  Scissors,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "~/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Textarea } from "~/components/ui/textarea";
import {
  DEFAULT_SERVICE_COLOR,
  normalizeHexColor,
  readableTextColor,
  SERVICE_COLOR_PALETTE,
} from "~/lib/colors";
import { plural } from "~/lib/dashboard/labels";
import { cn } from "~/lib/utils";
import {
  fitUnattendedPhases,
  ServiceUnattendedWindowField,
  suggestUnattendedPhases,
  type UnattendedPhaseDraft,
} from "./ServiceUnattendedWindowField";

export type Category = { id: string; name: string };

/** What one location does with a service. Null when no location is in context. */
export type LocationSettings = {
  enabled: boolean;
  priceOverride: number | null;
  durationOverride: number | null;
  slotIntervalMinutes: number | null;
};

export type CatalogService = {
  id: number;
  name: string;
  description: string | null;
  duration: number;
  price: number;
  color: string;
  categoryId: string | null;
  categoryName: string | null;
  workerCount: number;
  unattendedOffsetMinutes: number | null;
  unattendedDurationMinutes: number | null;
  /** Still ahead in the book: what an edit to the window would reach. */
  futureAppointmentCount: number;
  /** Every visit ever booked on it, past included. */
  appointmentCount: number;
  archived: boolean;
  location: LocationSettings | null;
};

export type LocationContext = {
  name: string;
  /** Whether this actor may turn services on and off here at all. */
  canManage: boolean;
  canManageBookingIntervals: boolean;
  defaultSlotIntervalMinutes: number;
};

type Draft = {
  name: string;
  description: string;
  duration: string;
  price: string;
  color: string;
  categoryId: string;
  unattendedEnabled: boolean;
  phases: UnattendedPhaseDraft;
  applyToFutureAppointments: boolean;
  location: {
    enabled: boolean;
    priceOverride: string;
    durationOverride: string;
    slotIntervalMinutes: string;
  };
};

const emptyDraft: Draft = {
  name: "",
  description: "",
  duration: "60",
  price: "0",
  color: DEFAULT_SERVICE_COLOR,
  categoryId: "none",
  unattendedEnabled: false,
  phases: suggestUnattendedPhases(60),
  applyToFutureAppointments: false,
  location: {
    enabled: true,
    priceOverride: "",
    durationOverride: "",
    slotIntervalMinutes: "",
  },
};

const NO_CATEGORY = "Bez kategorije";

/** An empty field and a null override are the same thing: "kao svugdje". */
const asText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value);

function locationChanged(
  service: CatalogService,
  draft: Draft["location"],
): boolean {
  const current = service.location;
  if (!current) return false;
  return (
    current.enabled !== draft.enabled ||
    asText(current.priceOverride) !== draft.priceOverride.trim() ||
    asText(current.durationOverride) !== draft.durationOverride.trim() ||
    asText(current.slotIntervalMinutes) !== draft.slotIntervalMinutes.trim()
  );
}

/**
 * The whole service catalog on one screen.
 *
 * It used to be two screens stacked: the business catalog listed every service
 * as a card, and underneath it the location list did the same again with a
 * different set of fields and its own Save button per card. Forty services
 * meant eighty cards and two different places to change one thing, so the
 * catalog was mostly scrolling and guessing which list you were in.
 *
 * Here there is one line per service and one editor behind it. What the service
 * costs everywhere and what it does at this location are two tabs of the same
 * dialog, saved by the same button, because to the person using it they are one
 * decision about one service. Retired services are a filter rather than a third
 * list, so the page never grows a section nobody is looking at.
 */
export function ServiceCatalog({
  services,
  categories,
  currency,
  canManageCatalog,
  location,
}: {
  services: CatalogService[];
  categories: Category[];
  currency: string;
  /** Owners edit the catalog itself; everyone else only their location's use of it. */
  canManageCatalog: boolean;
  location: LocationContext | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const [editing, setEditing] = useState<CatalogService | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [confirmCategoryDelete, setConfirmCategoryDelete] = useState(false);
  const [archiving, setArchiving] = useState<CatalogService | null>(null);
  const [archiveAgreed, setArchiveAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const money = useMemo(
    () => new Intl.NumberFormat("hr-HR", { style: "currency", currency }),
    [currency],
  );

  const activeCount = services.filter((service) => !service.archived).length;
  const archivedCount = services.length - activeCount;

  /**
   * Search, then the category filter, then the active/retired switch -- in that
   * order so a search always looks through the whole catalog rather than only
   * through whatever the filters happen to be showing.
   */
  const visible = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("hr");
    return services.filter((service) => {
      if (service.archived !== showArchived) return false;
      if (
        categoryFilter !== "all" &&
        (service.categoryId ?? "none") !== categoryFilter
      )
        return false;
      if (!needle) return true;
      return [service.name, service.description, service.categoryName]
        .filter(Boolean)
        .some((field) => field!.toLocaleLowerCase("hr").includes(needle));
    });
  }, [categoryFilter, search, services, showArchived]);

  /** One group per category, in category order, uncategorised last. */
  const groups = useMemo(() => {
    const byCategory = new Map<string, CatalogService[]>();
    for (const service of visible) {
      const key = service.categoryId ?? "none";
      byCategory.set(key, [...(byCategory.get(key) ?? []), service]);
    }
    const sections = categories
      .map((category) => ({
        key: category.id,
        category,
        services: byCategory.get(category.id) ?? [],
      }))
      .filter((section) => section.services.length > 0);
    const uncategorised = byCategory.get("none") ?? [];
    return uncategorised.length
      ? [...sections, { key: "none", category: null, services: uncategorised }]
      : sections;
  }, [categories, visible]);

  const filtered =
    search.trim().length > 0 ||
    categoryFilter !== "all" ||
    (showArchived && archivedCount > 0);

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("all");
    setShowArchived(false);
  };

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setDraft(emptyDraft);
  };

  const openEdit = (service: CatalogService) => {
    const configured =
      service.unattendedOffsetMinutes !== null &&
      service.unattendedDurationMinutes !== null;
    setCreating(false);
    setEditing(service);
    setDraft({
      name: service.name,
      description: service.description ?? "",
      duration: String(service.duration),
      price: String(service.price),
      color: normalizeHexColor(service.color, DEFAULT_SERVICE_COLOR),
      categoryId: service.categoryId ?? "none",
      unattendedEnabled: configured,
      phases: configured
        ? {
            attendedBefore: service.unattendedOffsetMinutes!,
            unattended: service.unattendedDurationMinutes!,
            attendedAfter:
              service.duration -
              service.unattendedOffsetMinutes! -
              service.unattendedDurationMinutes!,
          }
        : suggestUnattendedPhases(service.duration),
      applyToFutureAppointments: false,
      location: {
        enabled: service.location?.enabled ?? true,
        priceOverride: asText(service.location?.priceOverride),
        durationOverride: asText(service.location?.durationOverride),
        slotIntervalMinutes: asText(service.location?.slotIntervalMinutes),
      },
    });
  };

  const closeEditor = () => {
    setEditing(null);
    setCreating(false);
  };

  /** The phases own the total whenever the window is on, so they stay in step. */
  const setPhases = (phases: UnattendedPhaseDraft) =>
    setDraft((current) => ({
      ...current,
      phases,
      duration: String(
        phases.attendedBefore + phases.unattended + phases.attendedAfter,
      ),
    }));

  const setDuration = (duration: string) =>
    setDraft((current) => {
      const minutes = Number(duration);
      return {
        ...current,
        duration,
        phases:
          current.unattendedEnabled && Number.isFinite(minutes) && minutes >= 15
            ? fitUnattendedPhases(current.phases, minutes)
            : current.phases,
      };
    });

  const numberOrNull = (value: string) =>
    value.trim() === "" ? null : Number(value);

  const saveLocationSettings = async (
    serviceId: number,
    settings: Draft["location"],
  ) => {
    const response = await fetch(`/api/admin/location-services/${serviceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: settings.enabled,
        priceOverride: numberOrNull(settings.priceOverride),
        durationOverride: numberOrNull(settings.durationOverride),
        ...(location?.canManageBookingIntervals
          ? { slotIntervalMinutes: numberOrNull(settings.slotIntervalMinutes) }
          : {}),
      }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok)
      throw new Error(body.error ?? "Spremanje za lokaciju nije uspjelo.");
  };

  /**
   * One button for both halves of the dialog.
   *
   * The catalog is saved first because the location row is meaningless without
   * it -- on a brand-new service it does not exist until the POST has returned
   * an id. When the actor may only manage the location, the catalog call is
   * skipped entirely rather than sent and rejected.
   */
  const save = async () => {
    setSaving(true);
    try {
      let serviceId = editing?.id ?? null;
      let backfilled = 0;
      if (canManageCatalog) {
        const response = await fetch(
          serviceId
            ? `/api/admin/services/${serviceId}`
            : "/api/admin/services",
          {
            method: serviceId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: draft.name,
              description: draft.description,
              duration: Number(draft.duration),
              price: Number(draft.price),
              color: draft.color,
              categoryId: draft.categoryId === "none" ? null : draft.categoryId,
              unattendedOffsetMinutes: draft.unattendedEnabled
                ? draft.phases.attendedBefore
                : null,
              unattendedDurationMinutes: draft.unattendedEnabled
                ? draft.phases.unattended
                : null,
              applyToFutureAppointments:
                draft.unattendedEnabled && draft.applyToFutureAppointments,
            }),
          },
        );
        const body = (await response.json()) as {
          id?: number;
          error?: string;
          updatedAppointments?: number;
        };
        if (!response.ok)
          throw new Error(body.error ?? "Spremanje nije uspjelo.");
        serviceId = serviceId ?? body.id ?? null;
        backfilled = body.updatedAppointments ?? 0;
      }
      // Only when the location half was actually touched. That route takes an
      // advisory lock per worker who offers the service, which is not something
      // to pay for every time someone renames a service.
      if (
        editing &&
        location?.canManage &&
        serviceId &&
        locationChanged(editing, draft.location)
      ) {
        await saveLocationSettings(serviceId, draft.location);
      }
      toast.success(
        backfilled
          ? `Promjene su spremljene i primijenjene na ${backfilled} ${plural(backfilled, "termin", "termina", "termina")}.`
          : editing
            ? "Promjene su spremljene."
            : "Usluga je dodana.",
      );
      closeEditor();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  /** The row switch: one field, saved on the spot, no dialog to open. */
  const toggleAtLocation = async (
    service: CatalogService,
    enabled: boolean,
  ) => {
    if (!service.location) return;
    setTogglingId(service.id);
    try {
      // Everything but `enabled` is carried over untouched: this switch is one
      // field, not a save of whatever the editor last held.
      await saveLocationSettings(service.id, {
        enabled,
        priceOverride: asText(service.location.priceOverride),
        durationOverride: asText(service.location.durationOverride),
        slotIntervalMinutes: asText(service.location.slotIntervalMinutes),
      });
      toast.success(
        enabled
          ? `„${service.name}” se nudi u ${location?.name ?? "lokaciji"}.`
          : `„${service.name}” se više ne nudi u ${location?.name ?? "lokaciji"}.`,
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setTogglingId(null);
    }
  };

  const setArchived = async (
    service: { id: number; name: string },
    archived: boolean,
  ) => {
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/services/${service.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived, confirm: archived }),
      });
      const body = (await response.json()) as {
        error?: string;
        futureAppointments?: number;
      };
      if (!response.ok)
        throw new Error(
          body.error ??
            (archived ? "Arhiviranje nije uspjelo." : "Vraćanje nije uspjelo."),
        );
      const ahead = body.futureAppointments ?? 0;
      toast.success(
        !archived
          ? `„${service.name}” je ponovno u ponudi.`
          : ahead
            ? `„${service.name}” je arhivirana. ${ahead} ${plural(ahead, "budući termin i dalje stoji u rasporedu", "buduća termina i dalje stoje u rasporedu", "budućih termina i dalje stoji u rasporedu")}.`
            : `„${service.name}” je arhivirana.`,
      );
      setArchiving(null);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        editingCategory
          ? `/api/admin/service-categories/${editingCategory.id}`
          : "/api/admin/service-categories",
        {
          method: editingCategory ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: categoryName }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(
        editingCategory ? "Grupa je preimenovana." : "Grupa je dodana.",
      );
      setCategoryName("");
      setEditingCategory(null);
      setCategoryOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async () => {
    if (!editingCategory) return;
    setSaving(true);
    try {
      const response = await fetch(
        `/api/admin/service-categories/${editingCategory.id}`,
        { method: "DELETE" },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Brisanje nije uspjelo.");
      toast.success("Grupa je obrisana. Usluge su premještene u „Bez grupe”.");
      setEditingCategory(null);
      setConfirmCategoryDelete(false);
      setCategoryOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Brisanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const editorOpen = editing !== null || creating;

  /**
   * The two halves of the editor, built once.
   *
   * Which of them appears is a permission question, not a layout one: an owner
   * standing in a location gets both as tabs, an owner with no location gets
   * only the catalog, and a location manager -- who may not touch the catalog
   * at all -- gets only what this location does with the service. A service
   * that has not been saved yet has no location row to override, so it never
   * shows the second half.
   */
  const catalogPane = canManageCatalog ? (
    <>
      <CatalogFields
        draft={draft}
        setDraft={setDraft}
        setDuration={setDuration}
        setPhases={setPhases}
        categories={categories}
        currency={currency}
        slotIntervalMinutes={location?.defaultSlotIntervalMinutes ?? null}
        locationName={location?.name ?? null}
        futureAppointmentCount={editing?.futureAppointmentCount ?? 0}
      />
      {creating && location && (
        <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          Nakon spremanja usluga se automatski nudi u {location.name}. Posebnu
          cijenu ili trajanje za tu lokaciju možete postaviti ponovnim
          otvaranjem usluge.
        </p>
      )}
    </>
  ) : null;
  const locationPane =
    editing && location?.canManage ? (
      <LocationFields
        draft={draft}
        setDraft={setDraft}
        currency={currency}
        location={location}
        service={editing}
      />
    ) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Usluge
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Ovdje je popis svega što nudite. Kliknite na uslugu da promijenite
            cijenu, trajanje ili boju u kalendaru.
          </p>
        </div>
        {canManageCatalog && (
          <div className="flex flex-wrap gap-2 sm:shrink-0">
            <Button
              variant="outline"
              onClick={() => {
                setEditingCategory(null);
                setCategoryName("");
                setConfirmCategoryDelete(false);
                setCategoryOpen(true);
              }}
            >
              <Tags />
              Nova grupa
            </Button>
            <Button onClick={openCreate}>
              <Plus />
              Nova usluga
            </Button>
          </div>
        )}
      </div>

      {services.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <div className="rounded-full bg-primary/10 p-3 text-primary">
              <Scissors className="size-6" />
            </div>
            <h2 className="mt-4 font-semibold">Još nema usluga</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Dodajte prvu uslugu, a zatim je dodijelite djelatnicima.
            </p>
            {canManageCatalog && (
              <Button className="mt-5" onClick={openCreate}>
                <Plus />
                Dodaj uslugu
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Sticky so the search box stays reachable however long the list is. */}
          <div className="sticky top-0 z-20 -mx-1 rounded-xl border bg-background/95 px-3 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Traži uslugu po nazivu…"
                  aria-label="Traži uslugu"
                  className="h-11 pl-9 pr-9"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Obriši pretragu"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                >
                  <SelectTrigger
                    className="h-11 w-full min-w-44 sm:w-auto"
                    aria-label="Filtriraj po grupi"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Sve grupe</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="none">{NO_CATEGORY}</SelectItem>
                  </SelectContent>
                </Select>
                {archivedCount > 0 && (
                  <div
                    role="group"
                    aria-label="Prikaži"
                    className="flex h-11 items-center rounded-lg border bg-muted/40 p-1"
                  >
                    <StatusToggle
                      active={!showArchived}
                      onClick={() => setShowArchived(false)}
                      label="U ponudi"
                      count={activeCount}
                    />
                    <StatusToggle
                      active={showArchived}
                      onClick={() => setShowArchived(true)}
                      label="Arhivirane"
                      count={archivedCount}
                    />
                  </div>
                )}
              </div>
            </div>
            <p className="mt-2 px-0.5 text-xs text-muted-foreground">
              {visible.length === services.length
                ? `${services.length} ${plural(services.length, "usluga", "usluge", "usluga")}`
                : `Prikazano ${visible.length} od ${showArchived ? archivedCount : activeCount} ${plural(showArchived ? archivedCount : activeCount, "usluge", "usluge", "usluga")}`}
              {location && !showArchived && (
                <>
                  {" · "}
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" />
                    {location.name}
                  </span>
                </>
              )}
            </p>
          </div>

          {showArchived && (
            <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              Arhivirane usluge se više ne mogu naručiti, ali stari termini
              ostaju zapisani. Vratite ih kad god zatrebaju.
            </p>
          )}

          {groups.length === 0 ? (
            <div className="rounded-xl border border-dashed px-4 py-12 text-center">
              <p className="text-sm text-muted-foreground">
                {search.trim()
                  ? `Nema usluge koja odgovara pretrazi „${search.trim()}”.`
                  : "Nema usluga u ovom prikazu."}
              </p>
              {filtered && (
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={clearFilters}
                >
                  Prikaži sve usluge
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => {
                const open = !collapsed[group.key];
                return (
                  <Collapsible
                    key={group.key}
                    open={open}
                    onOpenChange={(next) =>
                      setCollapsed((current) => ({
                        ...current,
                        [group.key]: !next,
                      }))
                    }
                    className="overflow-hidden rounded-xl bg-card"
                  >
                    <div className="flex items-center gap-1 bg-primary/10 pr-2">
                      <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 px-4 py-3 text-left hover:bg-muted/60">
                        <ChevronDown
                          className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform",
                            !open && "-rotate-90",
                          )}
                        />
                        <span className="truncate font-semibold">
                          {group.category?.name ?? NO_CATEGORY}
                        </span>
                        <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground">
                          {group.services.length}
                        </span>
                      </CollapsibleTrigger>
                      {canManageCatalog && group.category && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="shrink-0 text-muted-foreground"
                          onClick={() => {
                            setEditingCategory(group.category);
                            setCategoryName(group.category.name);
                            setConfirmCategoryDelete(false);
                            setCategoryOpen(true);
                          }}
                          aria-label={`Preimenuj grupu ${group.category.name}`}
                        >
                          <Pencil className="size-3.5" />
                          <span className="hidden sm:inline">Preimenuj</span>
                        </Button>
                      )}
                    </div>
                    <CollapsibleContent>
                      <ul className="divide-y">
                        {group.services.map((service) => (
                          <ServiceRow
                            key={service.id}
                            service={service}
                            money={money}
                            location={location}
                            canManageCatalog={canManageCatalog}
                            toggling={togglingId === service.id}
                            busy={saving}
                            onOpen={() => openEdit(service)}
                            onToggle={(enabled) =>
                              void toggleAtLocation(service, enabled)
                            }
                            onRestore={() => void setArchived(service, false)}
                          />
                        ))}
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </div>
          )}
        </>
      )}

      <Dialog open={editorOpen} onOpenChange={(open) => !open && closeEditor()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? editing.name : "Nova usluga"}</DialogTitle>
            <DialogDescription>
              {canManageCatalog
                ? "Cijena i trajanje vrijede svugdje. Pojedinom djelatniku trajanje se može promijeniti na njegovom profilu."
                : `Ove postavke vrijede samo za ${location?.name ?? "ovu lokaciju"}.`}
            </DialogDescription>
          </DialogHeader>

          {catalogPane && locationPane ? (
            <Tabs defaultValue="catalog" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-2">
                <TabsTrigger value="catalog" className="py-2">
                  Usluga
                </TabsTrigger>
                <TabsTrigger value="location" className="min-w-0 py-2">
                  <span className="truncate">Na lokaciji {location?.name}</span>
                </TabsTrigger>
              </TabsList>
              <TabsContent value="catalog" className="mt-4">
                {catalogPane}
              </TabsContent>
              <TabsContent value="location" className="mt-4">
                {locationPane}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="py-1">{catalogPane ?? locationPane}</div>
          )}

          <DialogFooter className="gap-2 sm:justify-between sm:gap-0">
            {editing && canManageCatalog ? (
              <Button
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={saving}
                onClick={() => {
                  setArchiving(editing);
                  setArchiveAgreed(false);
                  closeEditor();
                }}
              >
                <Archive className="size-4" />
                Arhiviraj
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
              <Button variant="outline" onClick={closeEditor} disabled={saving}>
                Odustani
              </Button>
              <Button
                onClick={save}
                disabled={saving || draft.name.trim().length < 2}
              >
                {saving && <LoaderCircle className="animate-spin" />}
                {editing ? "Spremi promjene" : "Dodaj uslugu"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Preimenuj grupu" : "Nova grupa usluga"}
            </DialogTitle>
            <DialogDescription>
              Grupe samo slažu usluge u popisu, npr. „Manikura” ili „Pedikura”.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label className="mb-2 block">Naziv grupe</Label>
            <Input
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
              className="h-11"
            />
          </div>
          {confirmCategoryDelete && editingCategory && (
            <div className="rounded-lg bg-destructive/10 p-3">
              <p className="text-sm font-medium">
                Obrisati grupu „{editingCategory.name}”?
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Usluge se ne brišu — prelaze u „{NO_CATEGORY}” i ostaju dostupne
                za naručivanje.
              </p>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between sm:gap-0">
            {editingCategory ? (
              <Button
                variant={confirmCategoryDelete ? "destructive" : "ghost"}
                className={
                  confirmCategoryDelete
                    ? undefined
                    : "text-destructive hover:text-destructive"
                }
                disabled={saving}
                onClick={() =>
                  confirmCategoryDelete
                    ? void deleteCategory()
                    : setConfirmCategoryDelete(true)
                }
              >
                {saving && confirmCategoryDelete ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                {confirmCategoryDelete ? "Potvrdi brisanje" : "Obriši"}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
              <Button
                variant="outline"
                onClick={() => setCategoryOpen(false)}
                disabled={saving}
              >
                Odustani
              </Button>
              <Button
                onClick={saveCategory}
                disabled={saving || categoryName.trim().length < 2}
              >
                {saving && !confirmCategoryDelete && (
                  <LoaderCircle className="animate-spin" />
                )}
                {editingCategory ? "Spremi" : "Dodaj grupu"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={archiving !== null}
        onOpenChange={(open) => !open && setArchiving(null)}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>Arhiviraj „{archiving?.name}”?</DialogTitle>
            <DialogDescription>
              Usluga nestaje iz ponude, obrasca za naručivanje i s popisa
              djelatnika. Termini koji je već koriste ostaju netaknuti.
            </DialogDescription>
          </DialogHeader>
          {archiving && (
            <div className="grid gap-5 py-1">
              <div className="rounded-lg bg-muted/60 p-3 text-sm">
                <p className="font-medium">
                  {archiving.appointmentCount === 0
                    ? "Ova usluga nema nijedan termin."
                    : `${archiving.appointmentCount} ${plural(archiving.appointmentCount, "termin zadržava", "termina zadržavaju", "termina zadržava")} naziv, cijenu i trajanje ove usluge`}
                </p>
                {archiving.futureAppointmentCount > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {`${archiving.futureAppointmentCount} ${plural(archiving.futureAppointmentCount, "budući termin ostaje", "buduća termina ostaju", "budućih termina ostaje")} u rasporedu i nastavlja se normalno. Novi termini za ovu uslugu više se ne mogu zakazati.`}
                  </p>
                )}
              </div>
              <Label className="flex cursor-pointer items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 font-normal">
                <Checkbox
                  className="mt-0.5"
                  checked={archiveAgreed}
                  onCheckedChange={(checked) =>
                    setArchiveAgreed(checked === true)
                  }
                />
                <span className="text-sm">
                  Razumijem da se „{archiving.name}” više neće moći naručiti.
                  Uslugu mogu vratiti u ponudu u bilo kojem trenutku.
                </span>
              </Label>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setArchiving(null)}
              disabled={saving}
            >
              Odustani
            </Button>
            <Button
              variant="destructive"
              onClick={() => archiving && void setArchived(archiving, true)}
              disabled={saving || !archiveAgreed}
            >
              {saving ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Archive className="size-4" />
              )}
              Arhiviraj uslugu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusToggle({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition",
        active && "bg-background text-foreground shadow-sm",
      )}
    >
      {label}
      <span className="text-xs opacity-70">{count}</span>
    </button>
  );
}

/**
 * One service, one line.
 *
 * The whole line is the button that opens the editor, so there is no small
 * target to hunt for -- the pencil on the right is a hint about what a click
 * does rather than the only way to do it. The location switch is deliberately
 * outside that button: turning a service off here is the one change frequent
 * enough to be worth doing without opening anything.
 */
function ServiceRow({
  service,
  money,
  location,
  canManageCatalog,
  toggling,
  busy,
  onOpen,
  onToggle,
  onRestore,
}: {
  service: CatalogService;
  money: Intl.NumberFormat;
  location: LocationContext | null;
  canManageCatalog: boolean;
  toggling: boolean;
  busy: boolean;
  onOpen: () => void;
  onToggle: (enabled: boolean) => void;
  onRestore: () => void;
}) {
  const price = service.location?.priceOverride ?? service.price;
  const duration = service.location?.durationOverride ?? service.duration;
  const overridden =
    service.location != null &&
    (service.location.priceOverride !== null ||
      service.location.durationOverride !== null ||
      service.location.slotIntervalMinutes !== null);
  const offHere = service.location != null && !service.location.enabled;

  if (service.archived) {
    return (
      <li className="flex items-center gap-3 px-4 py-3">
        <span
          aria-hidden
          className="size-3 shrink-0 rounded-full opacity-40"
          style={{ backgroundColor: service.color }}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-muted-foreground">
            {service.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {service.appointmentCount}{" "}
            {plural(
              service.appointmentCount,
              "termin u povijesti",
              "termina u povijesti",
              "termina u povijesti",
            )}
          </p>
        </div>
        {canManageCatalog && (
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            disabled={busy}
            onClick={onRestore}
          >
            <ArchiveRestore className="size-4" />
            Vrati u ponudu
          </Button>
        )}
      </li>
    );
  }

  return (
    <li className={cn("relative", offHere && "bg-muted/30")}>
      <div className="flex items-center gap-2 pr-3 sm:gap-3 sm:pr-4">
        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
        >
          <span
            aria-hidden
            className={cn(
              "size-3 shrink-0 rounded-full",
              offHere && "opacity-40",
            )}
            style={{ backgroundColor: service.color }}
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className={cn(
                  "truncate font-medium",
                  offHere && "text-muted-foreground",
                )}
              >
                {service.name}
              </span>
              {offHere && <Badge tone="muted">ne nudi se ovdje</Badge>}
              {overridden && !offHere && (
                <Badge tone="muted">posebno za ovu lokaciju</Badge>
              )}
              {service.unattendedDurationMinutes !== null && (
                <Badge tone="violet">
                  međutermin {service.unattendedDurationMinutes} min
                </Badge>
              )}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground sm:hidden">
              <span>{duration} min</span>
              <span>{money.format(price)}</span>
              <span>
                {service.workerCount}{" "}
                {plural(
                  service.workerCount,
                  "djelatnik",
                  "djelatnika",
                  "djelatnika",
                )}
              </span>
            </span>
          </span>
          <span className="hidden shrink-0 items-center gap-5 text-sm sm:flex">
            <span className="w-20 text-right tabular-nums text-muted-foreground">
              {duration} min
            </span>
            <span className="w-24 text-right font-semibold tabular-nums">
              {money.format(price)}
            </span>
            <span className="w-28 text-right text-xs text-muted-foreground">
              {service.workerCount}{" "}
              {plural(
                service.workerCount,
                "djelatnik",
                "djelatnika",
                "djelatnika",
              )}
            </span>
          </span>
          <Pencil className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
        </button>
        {location?.canManage && service.location && (
          <div className="flex shrink-0 items-center gap-2">
            <span
              aria-hidden
              className="hidden text-xs text-muted-foreground lg:block"
            >
              nudi se
            </span>
            {toggling ? (
              <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
            ) : (
              <Switch
                checked={service.location.enabled}
                onCheckedChange={onToggle}
                aria-label={`${service.name} — nudi se u ${location.name}`}
              />
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function Badge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "muted" | "violet";
}) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
        tone === "muted" && "bg-muted text-muted-foreground",
        tone === "violet" &&
          "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
      )}
    >
      {children}
    </span>
  );
}

/** Everything that is true about the service wherever it is sold. */
function CatalogFields({
  draft,
  setDraft,
  setDuration,
  setPhases,
  categories,
  currency,
  slotIntervalMinutes,
  locationName,
  futureAppointmentCount,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  setDuration: (value: string) => void;
  setPhases: (phases: UnattendedPhaseDraft) => void;
  categories: Category[];
  currency: string;
  slotIntervalMinutes: number | null;
  locationName: string | null;
  futureAppointmentCount: number;
}) {
  return (
    <div className="grid gap-5">
      <Field label="Naziv usluge">
        <Input
          className="h-11"
          value={draft.name}
          onChange={(event) =>
            setDraft((current) => ({ ...current, name: event.target.value }))
          }
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Trajanje" hint="u minutama">
          <Input
            className="h-11"
            type="number"
            min={5}
            step={5}
            inputMode="numeric"
            value={draft.duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </Field>
        <Field label="Cijena" hint={currency}>
          <Input
            className="h-11"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={draft.price}
            onChange={(event) =>
              setDraft((current) => ({ ...current, price: event.target.value }))
            }
          />
        </Field>
      </div>
      <Field label="Grupa" hint="samo za slaganje popisa">
        <Select
          value={draft.categoryId}
          onValueChange={(categoryId) =>
            setDraft((current) => ({ ...current, categoryId }))
          }
        >
          <SelectTrigger className="h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{NO_CATEGORY}</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <ColorField
        value={draft.color}
        onChange={(color) => setDraft((current) => ({ ...current, color }))}
        name={draft.name}
      />
      <Field label="Opis" hint="nije obavezno">
        <Textarea
          value={draft.description}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              description: event.target.value,
            }))
          }
        />
      </Field>
      <ServiceUnattendedWindowField
        enabled={draft.unattendedEnabled}
        onEnabledChange={(unattendedEnabled) =>
          setDraft((current) => ({
            ...current,
            unattendedEnabled,
            phases: unattendedEnabled
              ? fitUnattendedPhases(
                  suggestUnattendedPhases(Number(current.duration)),
                  Number(current.duration),
                )
              : current.phases,
            applyToFutureAppointments: false,
          }))
        }
        phases={draft.phases}
        onPhasesChange={setPhases}
        durationMinutes={Number(draft.duration)}
        slotIntervalMinutes={slotIntervalMinutes}
        locationName={locationName}
        futureAppointmentCount={futureAppointmentCount}
        applyToFutureAppointments={draft.applyToFutureAppointments}
        onApplyToFutureAppointmentsChange={(applyToFutureAppointments) =>
          setDraft((current) => ({ ...current, applyToFutureAppointments }))
        }
      />
    </div>
  );
}

/**
 * The colour picker.
 *
 * Twelve named swatches first, because picking from a row of colours is a
 * decision anyone can make in a second, and the native colour input second for
 * the salon that wants to match its own branding. The preview shows the colour
 * the way the calendar will actually show it, so nobody has to save and go look.
 */
function ColorField({
  value,
  onChange,
  name,
}: {
  value: string;
  onChange: (color: string) => void;
  name: string;
}) {
  const color = normalizeHexColor(value, DEFAULT_SERVICE_COLOR);
  return (
    <div>
      <Label className="mb-2 flex items-center gap-2">
        <Palette className="size-4 text-muted-foreground" />
        Boja u kalendaru
      </Label>
      <p className="mb-3 text-xs text-muted-foreground">
        Po ovoj boji ćete uslugu prepoznati u rasporedu.
      </p>
      <div className="flex flex-wrap gap-2">
        {SERVICE_COLOR_PALETTE.map((swatch) => {
          const selected = swatch.value === color;
          return (
            <button
              key={swatch.value}
              type="button"
              onClick={() => onChange(swatch.value)}
              title={swatch.label}
              aria-label={swatch.label}
              aria-pressed={selected}
              className={cn(
                "size-9 rounded-lg ring-1 ring-inset ring-black/10 transition hover:scale-105",
                selected &&
                  "ring-2 ring-foreground ring-offset-2 ring-offset-background",
              )}
              style={{ backgroundColor: swatch.value }}
            />
          );
        })}
        <label
          className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-dashed text-muted-foreground transition hover:border-foreground hover:text-foreground"
          title="Vlastita boja"
        >
          <Plus className="size-4" />
          <input
            type="color"
            className="sr-only"
            value={color}
            aria-label="Vlastita boja"
            onChange={(event) => onChange(event.target.value.toUpperCase())}
          />
        </label>
      </div>
      <div
        className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
        style={{ backgroundColor: color, color: readableTextColor(color) }}
      >
        <span className="truncate">{name.trim() || "Primjer termina"}</span>
        <span className="ml-auto shrink-0 text-xs opacity-80">{color}</span>
      </div>
    </div>
  );
}

/** What this one location does differently. Empty always means "kao svugdje". */
function LocationFields({
  draft,
  setDraft,
  currency,
  location,
  service,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  currency: string;
  location: LocationContext;
  service: CatalogService;
}) {
  const update = (patch: Partial<Draft["location"]>) =>
    setDraft((current) => ({
      ...current,
      location: { ...current.location, ...patch },
    }));
  const separation =
    draft.location.slotIntervalMinutes.trim() === ""
      ? location.defaultSlotIntervalMinutes
      : Number(draft.location.slotIntervalMinutes);
  return (
    <div className="grid gap-5">
      <Label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 font-normal">
        <span>
          <span className="block text-sm font-medium">
            Nudi se u {location.name}
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Isključeno, usluga se ovdje ne može naručiti.
          </span>
        </span>
        <Switch
          checked={draft.location.enabled}
          onCheckedChange={(enabled) => update({ enabled })}
        />
      </Label>
      <p className="text-sm text-muted-foreground">
        Polja ispod ostavite prazna da vrijedi ono što je upisano na usluzi.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cijena ovdje" hint={`inače ${service.price} ${currency}`}>
          <Input
            className="h-11"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder={String(service.price)}
            value={draft.location.priceOverride}
            onChange={(event) => update({ priceOverride: event.target.value })}
          />
        </Field>
        <Field label="Trajanje ovdje" hint={`inače ${service.duration} min`}>
          <Input
            className="h-11"
            type="number"
            min="5"
            step="5"
            inputMode="numeric"
            placeholder={String(service.duration)}
            value={draft.location.durationOverride}
            onChange={(event) =>
              update({ durationOverride: event.target.value })
            }
          />
        </Field>
      </div>
      {location.canManageBookingIntervals && (
        <Field
          label="Razmak između početaka"
          hint={`inače ${location.defaultSlotIntervalMinutes} min`}
        >
          <Input
            className="h-11"
            type="number"
            min="5"
            max="120"
            step="5"
            inputMode="numeric"
            disabled={!draft.location.enabled}
            placeholder={String(location.defaultSlotIntervalMinutes)}
            value={draft.location.slotIntervalMinutes}
            onChange={(event) =>
              update({ slotIntervalMinutes: event.target.value })
            }
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Na koliko minuta klijent može birati početak termina.
          </p>
          {service.unattendedDurationMinutes !== null && (
            <p className="mt-1 text-xs text-foreground">
              Usluga ima mjesto za međutermin od{" "}
              {service.unattendedDurationMinutes} min. Uz ovaj razmak drugom je
              klijentu na raspolaganju{" "}
              {Math.max(0, service.unattendedDurationMinutes - 2 * separation)}{" "}
              min.
            </p>
          )}
        </Field>
      )}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-2 flex flex-wrap items-baseline gap-x-2">
        {label}
        {hint && (
          <span className="text-xs font-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </Label>
      {children}
    </div>
  );
}
