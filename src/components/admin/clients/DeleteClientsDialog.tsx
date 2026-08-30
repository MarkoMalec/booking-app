"use client";

import { useState } from "react";
import { AlertTriangle, LoaderCircle, Trash2 } from "lucide-react";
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
} from "~/components/ui/dialog";
import { plural } from "~/lib/dashboard/labels";

const NAMES_SHOWN = 8;

export function DeleteClientsDialog({
  clients,
  open,
  onOpenChange,
  onDeleted,
}: {
  clients: { id: string; name: string; nextAppointment: string | null }[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const upcoming = clients.filter((client) => client.nextAppointment);
  const shown = clients.slice(0, NAMES_SHOWN);
  const hidden = clients.length - shown.length;

  const remove = async () => {
    setDeleting(true);
    try {
      const response = await fetch("/api/admin/clients/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientIds: clients.map((client) => client.id) }),
      });
      const body = (await response.json()) as {
        archived?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(body.error ?? "Brisanje nije uspjelo.");
      toast.success(
        `Izbrisano ${body.archived ?? clients.length} ${plural(
          body.archived ?? clients.length,
          "klijent",
          "klijenta",
          "klijenata",
        )}. Povijest termina je sačuvana.`,
      );
      onOpenChange(false);
      onDeleted();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Brisanje nije uspjelo.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Trash2 className="size-5" />
          </div>
          <DialogTitle>
            Izbrisati {clients.length}{" "}
            {plural(clients.length, "klijenta", "klijenta", "klijenata")}?
          </DialogTitle>
          <DialogDescription>
            Profili se brišu, a postojeći termini i njihovi kontaktni podaci
            ostaju sačuvani kao poslovna evidencija.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border bg-muted/40 p-3 text-sm">
          {shown.map((client) => (
            <li key={client.id} className="truncate">
              {client.name}
            </li>
          ))}
          {hidden > 0 && (
            <li className="text-muted-foreground">i još {hidden}…</li>
          )}
        </ul>
        {upcoming.length > 0 && (
          <p className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              {upcoming.length}{" "}
              {plural(upcoming.length, "klijent ima", "klijenta imaju", "klijenata ima")}{" "}
              budući termin. Termini ostaju u rasporedu, ali profil više neće
              biti u imeniku.
            </span>
          </p>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deleting}
          >
            Odustani
          </Button>
          <Button variant="destructive" onClick={remove} disabled={deleting}>
            {deleting && <LoaderCircle className="animate-spin" />}
            Izbriši {clients.length}{" "}
            {plural(clients.length, "klijenta", "klijenta", "klijenata")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
