"use client";

import { useState, type ReactNode, type ReactElement } from "react";
import { LoaderCircle, Pencil, Plus, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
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
import { Textarea } from "~/components/ui/textarea";

export type ClientDraft = {
  id?: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
};

const emptyClient: ClientDraft = { name: "", phone: "", email: "", notes: "" };

export function ClientFormDialog({
  mode,
  client,
  trigger,
}: {
  mode: "create" | "edit";
  client?: ClientDraft;
  trigger?: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<ClientDraft>(client ?? emptyClient);
  const router = useRouter();
  const editing = mode === "edit";
  const update = (field: keyof ClientDraft, value: string) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const save = async () => {
    if (!draft.name.trim() || (!draft.phone.trim() && !draft.email.trim())) {
      toast.error("Unesite ime te barem telefon ili e-mail.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        editing ? `/api/admin/clients/${client?.id}` : "/api/admin/clients",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: draft.name,
            phone: draft.phone,
            email: draft.email,
            notes: draft.notes,
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(editing ? "Klijent je ažuriran." : "Klijent je kreiran.");
      setOpen(false);
      if (!editing) setDraft(emptyClient);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger ?? (
                    <Button>
                      {editing ? <Pencil /> : <Plus />}
                      {editing ? "Uredi klijenta" : "Novi klijent"}
                    </Button>
                  )} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-xl">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <UserRound className="size-5" />
          </div>
          <DialogTitle>
            {editing ? "Uredi klijenta" : "Novi klijent"}
          </DialogTitle>
          <DialogDescription>
            Ime je obavezno. Za prepoznavanje klijenta unesite telefon ili
            e-mail.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <Field label="Ime i prezime" required className="sm:col-span-2">
            <Input
              value={draft.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="npr. Ana Horvat"
              autoFocus
            />
          </Field>
          <Field label="Telefon">
            <Input
              value={draft.phone}
              onChange={(event) => update("phone", event.target.value)}
              placeholder="+385 91 234 5678"
              inputMode="tel"
            />
          </Field>
          <Field label="E-mail">
            <Input
              value={draft.email}
              onChange={(event) => update("email", event.target.value)}
              placeholder="ana@email.com"
              type="email"
            />
          </Field>
          <Field label="Interne bilješke" className="sm:col-span-2">
            <Textarea
              value={draft.notes}
              onChange={(event) => update("notes", event.target.value)}
              placeholder="Preferencije, važne napomene…"
              rows={4}
            />
          </Field>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={saving}
          >
            Odustani
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            {editing ? "Spremi promjene" : "Kreiraj klijenta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  required,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-2 block">
        {label}
        {required ? " *" : ""}
      </Label>
      {children}
    </div>
  );
}
