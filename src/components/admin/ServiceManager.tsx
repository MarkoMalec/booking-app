"use client";

import { useState } from "react";
import {
  Clock3,
  LoaderCircle,
  Pencil,
  Plus,
  Scissors,
  Tags,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
};
type Draft = {
  name: string;
  description: string;
  duration: string;
  price: string;
  categoryId: string;
};

const emptyDraft: Draft = {
  name: "",
  description: "",
  duration: "60",
  price: "0",
  categoryId: "none",
};

export function ServiceManager({
  initialServices,
  initialCategories,
  currency,
}: {
  initialServices: ServiceItem[];
  initialCategories: Category[];
  currency: string;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [categoryName, setCategoryName] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const openCreate = () => {
    setEditingId(null);
    setDraft(emptyDraft);
    setEditorOpen(true);
  };
  const openEdit = (service: ServiceItem) => {
    setEditingId(service.id);
    setDraft({
      name: service.name,
      description: service.description ?? "",
      duration: String(service.duration),
      price: String(service.price),
      categoryId: service.categoryId ?? "none",
    });
    setEditorOpen(true);
  };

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
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(editingId ? "Usluga je ažurirana." : "Usluga je kreirana.");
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

  const createCategory = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/service-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryName }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Kreiranje nije uspjelo.");
      toast.success("Kategorija je kreirana.");
      setCategoryName("");
      setCategoryOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Kreiranje nije uspjelo.",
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
          <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="flex-1 sm:flex-none">
                <Tags />
                Nova kategorija
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
              <DialogHeader>
                <DialogTitle>Nova kategorija</DialogTitle>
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
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  onClick={createCategory}
                  disabled={saving || categoryName.trim().length < 2}
                >
                  {saving && <LoaderCircle className="animate-spin" />}Kreiraj
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button className="flex-1 sm:flex-none" onClick={openCreate}>
            <Plus />
            Nova usluga
          </Button>
        </div>
      </div>

      {initialServices.length === 0 ? (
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {initialServices.map((service) => (
            <Card
              key={service.id}
              className="group border-border/70 shadow-sm transition hover:border-primary/30 hover:shadow-md"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-lg">{service.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {service.category?.name ?? "Bez kategorije"}
                    </CardDescription>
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
                  <span className="flex items-center gap-1.5 text-sm">
                    <Clock3 className="size-4 text-muted-foreground" />
                    {service.duration} min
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
                  onChange={(event) =>
                    setDraft({ ...draft, duration: event.target.value })
                  }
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
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Odustani
            </Button>
            <Button onClick={saveService} disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" />}
              {editingId ? "Spremi promjene" : "Kreiraj uslugu"}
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
