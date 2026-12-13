"use client";

import { useState } from "react";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import {
  LoaderCircle,
  LockKeyhole,
  Palette,
  Trash2,
  UserRound,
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
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { useAdminPath } from "~/lib/admin/useAdminPath";
import { normalizeHexColor } from "~/lib/colors";

type WorkerProfileValue = {
  name: string;
  email: string;
  phone: string;
  bio: string;
  color: string;
  password: string;
};

export function WorkerProfileEditor({
  workerId,
  locationId,
  canRemoveFromLocation,
  initialValue,
  canManageAccount,
}: {
  workerId: number;
  /** The location whose permission covers this edit; needed in "Sve lokacije". */
  locationId: string;
  /** Off in "Sve lokacije", where "this location" would be ambiguous. */
  canRemoveFromLocation: boolean;
  initialValue: WorkerProfileValue;
  canManageAccount: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const router = useRouter();
  const scopedAdminPath = useAdminPath();
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        `/api/admin/workers/${workerId}/profile?locationId=${locationId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(value),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      setValue((current) => ({ ...current, password: "" }));
      toast.success("Profil djelatnika je spremljen.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    setRemoving(true);
    try {
      const response = await fetch(`/api/admin/workers/${workerId}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Uklanjanje nije uspjelo.");
      toast.success("Djelatnik je uklonjen s lokacije.");
      router.push(scopedAdminPath("djelatnici"));
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Uklanjanje nije uspjelo.",
      );
      setRemoving(false);
    }
  };
  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card className="shadow-xs">
        <CardHeader>
          <div className="flex gap-3">
            <div className="shrink-0 self-start rounded-lg bg-primary/10 p-2 text-primary">
              <UserRound className="size-5" />
            </div>
            <div>
              <CardTitle>Profil i kontakt</CardTitle>
              <CardDescription className="mt-1">
                Podaci koji se koriste u dashboardu i komunikaciji.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Ime i prezime">
            <Input
              value={value.name}
              onChange={(event) =>
                setValue({ ...value, name: event.target.value })
              }
            />
          </Field>
          <Field label="E-mail">
            <Input
              type="email"
              disabled={!canManageAccount}
              value={value.email}
              onChange={(event) =>
                setValue({ ...value, email: event.target.value })
              }
            />
          </Field>
          <Field label="Telefon">
            <Input
              value={value.phone}
              onChange={(event) =>
                setValue({ ...value, phone: event.target.value })
              }
            />
          </Field>
          <Field label="Boja u kalendaru" icon={<Palette className="size-4" />}>
            <div className="flex min-w-0 gap-2">
              <Input
                type="color"
                className="w-14 shrink-0 p-1"
                aria-label="Boja u kalendaru — birač"
                value={normalizeHexColor(value.color)}
                onChange={(event) =>
                  setValue({ ...value, color: event.target.value })
                }
              />
              <Input
                value={value.color}
                onChange={(event) =>
                  setValue({ ...value, color: event.target.value })
                }
              />
            </div>
          </Field>
          <Field
            label="Biografija / interne napomene"
            className="sm:col-span-2"
          >
            <Textarea
              rows={5}
              value={value.bio}
              onChange={(event) =>
                setValue({ ...value, bio: event.target.value })
              }
            />
          </Field>
        </CardContent>
      </Card>
      {canManageAccount && (
        <Card className="h-fit shadow-xs">
          <CardHeader>
            <div className="flex gap-3">
              <div className="shrink-0 self-start rounded-lg bg-primary/10 p-2 text-primary">
                <LockKeyhole className="size-5" />
              </div>
              <div>
                <CardTitle>Pristup računu</CardTitle>
                <CardDescription className="mt-1">
                  Ostavite prazno ako ne mijenjate lozinku.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Field label="Nova lozinka">
              <Input
                type="password"
                autoComplete="new-password"
                value={value.password}
                onChange={(event) =>
                  setValue({ ...value, password: event.target.value })
                }
                placeholder="Najmanje 8 znakova"
              />
            </Field>
          </CardContent>
        </Card>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between lg:col-span-2">
        {canRemoveFromLocation && (
          <Button
            variant="outline"
            className="text-destructive hover:text-destructive"
            onClick={() => setConfirmRemove(true)}
            disabled={saving || removing}
          >
            {removing ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
            Ukloni s lokacije
          </Button>
        )}
        <Button onClick={save} disabled={saving} className="sm:ml-auto">
          {saving && <LoaderCircle className="animate-spin" />}Spremi profil
        </Button>
      </div>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Ukloniti djelatnika s ove lokacije?"
        description="Povijesni termini ostat će sačuvani."
        confirmLabel="Ukloni s lokacije"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
function Field({
  label,
  icon,
  className,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-2 flex items-center gap-2">
        {icon}
        {label}
      </Label>
      {children}
    </div>
  );
}
