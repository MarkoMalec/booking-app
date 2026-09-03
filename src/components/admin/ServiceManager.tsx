"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Clock3,
  FolderOpen,
  LoaderCircle,
  Pencil,
  Plus,
  Scissors,
  Tags,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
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
import { Textarea } from "~/components/ui/textarea";
import { plural } from "~/lib/dashboard/labels";
import {
  fitUnattendedPhases,
  ServiceUnattendedWindowField,
  suggestUnattendedPhases,
  type UnattendedPhaseDraft,
} from "./ServiceUnattendedWindowField";

type Category = { id: string; name: string };
type ServiceItem = {
  id: number;
  name: string;
  description: string | null;
  duration: number;
  price: number;
  categoryId: string | null;
  category: Category | null;
  workerCount: number;
  unattendedOffsetMinutes: number | null;
  unattendedDurationMinutes: number | null;
  futureAppointmentCount: number;
  /** Every visit ever booked on it, past included. */
  appointmentCount: number;
};
/** A retired service: kept only so its history stays readable and restorable. */
type ArchivedServiceItem = {
  id: number;
  name: string;
  categoryName: string | null;
  appointmentCount: number;
};
type Draft = {
  name: string;
  description: string;
  duration: string;
  price: string;
  categoryId: string;
  unattendedEnabled: boolean;
  phases: UnattendedPhaseDraft;
  applyToFutureAppointments: boolean;
};

const emptyDraft: Draft = {
  name: "",
  description: "",
  duration: "60",
  price: "0",
  categoryId: "none",
  unattendedEnabled: false,
  phases: suggestUnattendedPhases(60),
  applyToFutureAppointments: false,
};

export function ServiceManager({
  initialServices,
  archivedServices,
  initialCategories,
  currency,
  slotIntervalMinutes,
  locationName,
}: {
  initialServices: ServiceItem[];
  archivedServices: ArchivedServiceItem[];
  initialCategories: Category[];
  currency: string;
  /** Null when an owner is looking at every location at once. */
  slotIntervalMinutes: number | null;
  locationName: string | null;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [categoryName, setCategoryName] = useState("");
  const [confirmCategoryDelete, setConfirmCategoryDelete] = useState(false);
  const [archivingService, setArchivingService] = useState<ServiceItem | null>(
    null,
  );
  const [archiveAgreed, setArchiveAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  /**
   * One section per category, in the order the categories are listed, with the
   * uncategorised services last so nothing is hidden from the overview.
   */
  const groups = useMemo(() => {
    const byCategory = new Map<string | null, ServiceItem[]>();
    for (const service of initialServices) {
      const key = service.categoryId ?? null;
      byCategory.set(key, [...(byCategory.get(key) ?? []), service]);
    }
    const sections = initialCategories.map((category) => ({
      category,
      services: byCategory.get(category.id) ?? [],
    }));
    const uncategorised = byCategory.get(null) ?? [];
    return uncategorised.length
      ? [...sections, { category: null, services: uncategorised }]
      : sections;
  }, [initialCategories, initialServices]);

  const openCreate = () => {
    setEditingId(null);
    setDraft(emptyDraft);
    setEditorOpen(true);
  };
  const openCategoryCreate = () => {
    setEditingCategory(null);
    setCategoryName("");
    setConfirmCategoryDelete(false);
    setCategoryOpen(true);
  };
  const openCategoryEdit = (category: Category) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setConfirmCategoryDelete(false);
    setCategoryOpen(true);
  };
  const openEdit = (service: ServiceItem) => {
    const configured =
      service.unattendedOffsetMinutes !== null &&
      service.unattendedDurationMinutes !== null;
    setEditingId(service.id);
    setDraft({
      name: service.name,
      description: service.description ?? "",
      duration: String(service.duration),
      price: String(service.price),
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
    });
    setEditorOpen(true);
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

  const editingService = initialServices.find(
    (service) => service.id === editingId,
  );

  const saveService = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        editingId ? `/api/admin/services/${editingId}` : "/api/admin/services",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: draft.name,
            description: draft.description,
            duration: Number(draft.duration),
            price: Number(draft.price),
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
        error?: string;
        updatedAppointments?: number;
      };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(
        body.updatedAppointments
          ? `Usluga je ažurirana i primijenjena na ${body.updatedAppointments} ${plural(body.updatedAppointments, "termin", "termina", "termina")}.`
          : editingId
            ? "Usluga je ažurirana."
            : "Usluga je kreirana.",
      );
      setEditorOpen(false);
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
        editingCategory
          ? "Kategorija je ažurirana."
          : "Kategorija je kreirana.",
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

  /**
   * A service is never retired on a single click: the dialog stays inert until
   * the owner has ticked the acknowledgement, which is reset at open so it can
   * never be carried over from a previous attempt.
   */
  const openServiceArchive = () => {
    if (!editingService) return;
    setArchivingService(editingService);
    setArchiveAgreed(false);
    setEditorOpen(false);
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
          ? `„${service.name}” je ponovno u katalogu.`
          : ahead
            ? `„${service.name}” je arhivirana. ${ahead} ${plural(ahead, "budući termin i dalje stoji u rasporedu", "buduća termina i dalje stoje u rasporedu", "budućih termina i dalje stoji u rasporedu")}.`
            : `„${service.name}” je arhivirana.`,
      );
      setArchivingService(null);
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
      toast.success(
        "Kategorija je obrisana. Usluge su premještene u „Bez kategorije”.",
      );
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Usluge i kategorije
          </h1>
          <p className="mt-2 text-muted-foreground">
            Centralni katalog cijena i zadanog trajanja. Individualna trajanja
            postavljaju se na profilu djelatnika.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <Button
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={openCategoryCreate}
          >
            <Tags />
            Nova kategorija
          </Button>
          <Button className="flex-1 sm:flex-none" onClick={openCreate}>
            <Plus />
            Nova usluga
          </Button>
        </div>
      </div>

      {initialServices.length === 0 && initialCategories.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <div className="rounded-full bg-primary/10 p-3 text-primary">
              <Scissors className="size-6" />
            </div>
            <h2 className="mt-4 font-semibold">Još nema usluga</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Kreirajte prvu uslugu, a zatim je dodijelite djelatnicima.
            </p>
            <Button className="mt-5" onClick={openCreate}>
              <Plus />
              Kreiraj uslugu
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.category?.id ?? "uncategorised"}>
              <div className="mb-3 flex flex-wrap items-center gap-2 border-b pb-2">
                <FolderOpen className="size-4 shrink-0 text-primary" />
                <h2 className="min-w-0 text-lg font-semibold tracking-tight">
                  {group.category?.name ?? "Bez kategorije"}
                </h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {group.services.length}{" "}
                  {plural(group.services.length, "usluga", "usluge", "usluga")}
                </span>
                {group.category && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto shrink-0"
                    onClick={() => openCategoryEdit(group.category)}
                    aria-label={`Uredi kategoriju ${group.category.name}`}
                  >
                    <Pencil className="size-3.5" />
                    Uredi kategoriju
                  </Button>
                )}
              </div>
              {group.services.length === 0 ? (
                <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                  U ovoj kategoriji još nema usluga.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {group.services.map((service) => (
                    <Card
                      key={service.id}
                      className="group border-border/70 shadow-sm transition hover:border-primary/30 hover:shadow-md"
                    >
                      <CardHeader>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <CardTitle className="text-lg">
                              {service.name}
                            </CardTitle>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(service)}
                            aria-label={`Uredi ${service.name}`}
                            className="shrink-0"
                          >
                            <Pencil className="size-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <p className="min-h-10 text-sm text-muted-foreground">
                          {service.description?.length
                            ? service.description
                            : "Nema opisa."}
                        </p>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                          <span className="flex flex-wrap items-center gap-1.5 text-sm">
                            <Clock3 className="size-4 text-muted-foreground" />
                            {service.duration} min
                            {service.unattendedDurationMinutes !== null && (
                              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-medium text-violet-900 dark:bg-violet-950 dark:text-violet-100">
                                međutermin {service.unattendedDurationMinutes}{" "}
                                min
                              </span>
                            )}
                          </span>
                          <span className="font-semibold">
                            {new Intl.NumberFormat("hr-HR", {
                              style: "currency",
                              currency,
                            }).format(service.price)}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {service.workerCount} djelatnika pruža uslugu
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          ))}
          {initialServices.length === 0 && (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Još nema usluga. Kreirajte prvu i dodijelite je kategoriji.
            </p>
          )}
        </div>
      )}

      {archivedServices.length > 0 && (
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-2 border-b pb-2">
            <Archive className="size-4 shrink-0 text-muted-foreground" />
            <h2 className="min-w-0 text-lg font-semibold tracking-tight text-muted-foreground">
              Arhivirane usluge
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {archivedServices.length}
            </span>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">
            Povučene iz kataloga, ali zadržane radi povijesti termina. Vratite
            ih kad god zatrebaju.
          </p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {archivedServices.map((service) => (
              <div
                key={service.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{service.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {service.categoryName ?? "Bez kategorije"} ·{" "}
                    {service.appointmentCount}{" "}
                    {plural(
                      service.appointmentCount,
                      "termin",
                      "termina",
                      "termina",
                    )}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0"
                  disabled={saving}
                  onClick={() => void setArchived(service, false)}
                  aria-label={`Vrati uslugu ${service.name}`}
                >
                  <ArchiveRestore className="size-4" />
                  Vrati
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Uredi uslugu" : "Nova usluga"}
            </DialogTitle>
            <DialogDescription>
              Postavite zadanu cijenu i trajanje. Trajanje se kasnije može
              prilagoditi po djelatniku.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 py-2">
            <Field label="Naziv">
              <Input
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
              />
            </Field>
            <Field label="Opis">
              <Textarea
                value={draft.description}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Trajanje (minute)">
                <Input
                  type="number"
                  min={5}
                  step={5}
                  value={draft.duration}
                  onChange={(event) => setDuration(event.target.value)}
                />
              </Field>
              <Field label={`Cijena (${currency})`}>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.price}
                  onChange={(event) =>
                    setDraft({ ...draft, price: event.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Kategorija">
              <Select
                value={draft.categoryId}
                onValueChange={(categoryId) =>
                  setDraft({ ...draft, categoryId })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Bez kategorije</SelectItem>
                  {initialCategories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              futureAppointmentCount={
                editingService?.futureAppointmentCount ?? 0
              }
              applyToFutureAppointments={draft.applyToFutureAppointments}
              onApplyToFutureAppointmentsChange={(applyToFutureAppointments) =>
                setDraft((current) => ({
                  ...current,
                  applyToFutureAppointments,
                }))
              }
            />
          </div>
          <DialogFooter className="gap-2 sm:justify-between sm:gap-0">
            {editingService ? (
              <Button
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={saving}
                onClick={openServiceArchive}
              >
                <Archive className="size-4" />
                Arhiviraj uslugu
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
              <Button variant="outline" onClick={() => setEditorOpen(false)}>
                Odustani
              </Button>
              <Button onClick={saveService} disabled={saving}>
                {saving && <LoaderCircle className="animate-spin" />}
                {editingId ? "Spremi promjene" : "Kreiraj uslugu"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Uredi kategoriju" : "Nova kategorija"}
            </DialogTitle>
            <DialogDescription>
              Grupirajte povezane usluge radi lakšeg upravljanja.
            </DialogDescription>
          </DialogHeader>
          <Field label="Naziv kategorije">
            <Input
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
            />
          </Field>
          {confirmCategoryDelete && editingCategory && (
            <div className="rounded-lg bg-destructive/10 p-3">
              <p className="text-sm font-medium">
                Obrisati kategoriju „{editingCategory.name}”?
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Usluge se ne brišu — prelaze u „Bez kategorije” i ostaju
                dostupne za rezervacije.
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
                {editingCategory ? "Spremi promjene" : "Kreiraj"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={archivingService !== null}
        onOpenChange={(open) => !open && setArchivingService(null)}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>Arhiviraj „{archivingService?.name}”</DialogTitle>
            <DialogDescription>
              Usluga se povlači iz kataloga, obrasca za rezervacije, dodjele
              djelatnicima i liste čekanja. Termini koji je već koriste ostaju
              netaknuti.
            </DialogDescription>
          </DialogHeader>
          {archivingService && (
            <div className="grid gap-5 py-1">
              <div className="rounded-lg bg-muted/60 p-3 text-sm">
                <p className="font-medium">
                  {archivingService.appointmentCount === 0
                    ? "Ova usluga nema nijedan termin."
                    : `${archivingService.appointmentCount} ${plural(archivingService.appointmentCount, "termin zadržava", "termina zadržavaju", "termina zadržava")} naziv, cijenu i trajanje ove usluge`}
                </p>
                {archivingService.futureAppointmentCount > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {`${archivingService.futureAppointmentCount} ${plural(archivingService.futureAppointmentCount, "budući termin ostaje", "buduća termina ostaju", "budućih termina ostaje")} u rasporedu i nastavlja se normalno. Novi termini za ovu uslugu više se ne mogu zakazati.`}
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
                  Razumijem da se „{archivingService.name}” više neće moći
                  rezervirati. Uslugu mogu vratiti u katalog u bilo kojem
                  trenutku.
                </span>
              </Label>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setArchivingService(null)}
              disabled={saving}
            >
              Odustani
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                archivingService && void setArchived(archivingService, true)
              }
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

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-2 block">{label}</Label>
      {children}
    </div>
  );
}
