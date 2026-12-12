"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

/** The danger zone of a location: archiving, confirmed by typing its name. */
export function ArchiveLocation({
  location,
  afterArchiveHref,
}: {
  location: { id: string; name: string };
  /** Where to go once this location's own URLs stop working. */
  afterArchiveHref: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  const archive = async () => {
    const response = await fetch(`/api/admin/locations/${location.id}`, {
      method: "DELETE",
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      toast.error(body.error ?? "Arhiviranje nije uspjelo.");
      return;
    }
    toast.success(`Lokacija ${location.name} je arhivirana.`);
    router.push(afterArchiveHref);
    router.refresh();
  };

  return (
    <Card className="flex flex-wrap items-center gap-4 border-destructive/30 px-5 py-4">
      <div className="min-w-56 flex-1">
        <p className="text-sm font-medium">Arhiviraj lokaciju</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Lokacija nestaje iz rezervacija. Stari termini ostaju zapisani.
        </p>
      </div>
      <Button
        variant="outline"
        className="text-destructive hover:text-destructive"
        onClick={() => {
          setTyped("");
          setOpen(true);
        }}
      >
        Arhiviraj {location.name}…
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Arhivirati lokaciju ${location.name}?`}
        description="Lokacija nestaje iz online rezervacija i izbornika. Povijesni termini ostaju sačuvani."
        confirmLabel="Arhiviraj lokaciju"
        destructive
        confirmDisabled={typed.trim() !== location.name}
        onConfirm={archive}
      >
        <div className="space-y-1.5">
          <Label htmlFor="archive-location-name">
            Upišite „{location.name}” za potvrdu
          </Label>
          <Input
            id="archive-location-name"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
          />
        </div>
      </ConfirmDialog>
    </Card>
  );
}
