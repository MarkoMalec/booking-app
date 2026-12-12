"use client";

import { useState } from "react";
import { LoaderCircle, Plus } from "lucide-react";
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
import {
  EMPTY_LOCATION,
  LocationFields,
  type LocationFormValue,
} from "./LocationFields";

export function NewLocationDialog() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [value, setValue] = useState<LocationFormValue>(EMPTY_LOCATION);
  const router = useRouter();

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Lokacija je dodana.");
      setOpen(false);
      setValue(EMPTY_LOCATION);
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
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Nova lokacija
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nova lokacija</DialogTitle>
          <DialogDescription>
            Radno vrijeme i pravila postavljate nakon spremanja, u postavkama
            lokacije.
          </DialogDescription>
        </DialogHeader>
        <LocationFields
          value={value}
          onChange={(next) => setValue((current) => ({ ...current, ...next }))}
        />
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Odustani
          </Button>
          <Button
            onClick={save}
            disabled={saving || value.name.trim().length < 2}
          >
            {saving && <LoaderCircle className="size-4 animate-spin" />}
            Dodaj lokaciju
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
