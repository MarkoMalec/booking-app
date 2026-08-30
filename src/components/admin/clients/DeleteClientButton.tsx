"use client";

import { useState } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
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
import { useAdminPath } from "~/lib/admin/useAdminPath";

export function DeleteClientButton({
  clientId,
  clientName,
}: {
  clientId: string;
  clientName: string;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const scopedAdminPath = useAdminPath();
  const remove = async () => {
    setDeleting(true);
    try {
      const response = await fetch(`/api/admin/clients/${clientId}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Brisanje nije uspjelo.");
      toast.success("Klijent je izbrisan. Povijest termina je sačuvana.");
      router.push(scopedAdminPath("klijenti"));
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Brisanje nije uspjelo.",
      );
      setDeleting(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <Trash2 />
          Izbriši
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>Izbrisati klijenta?</DialogTitle>
          <DialogDescription>
            Profil klijenta {clientName} bit će izbrisan. Postojeći termini i
            njihovi kontaktni podaci ostaju sačuvani kao poslovna evidencija.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={deleting}
          >
            Odustani
          </Button>
          <Button variant="destructive" onClick={remove} disabled={deleting}>
            {deleting && <LoaderCircle className="animate-spin" />}Izbriši
            klijenta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
