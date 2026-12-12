"use client";

import { useCallback, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import type { DuplicateGroup } from "~/lib/clients/duplicates";
import { MergeClientsDialog } from "./MergeClientsDialog";

/** "Spoji duplikate": likely duplicate profiles, each one click from a merge. */
export function DuplicateClientsDialog() {
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<DuplicateGroup[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [merging, setMerging] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    setGroups(null);
    setError(null);
    try {
      const response = await fetch("/api/admin/clients/duplicates");
      const body = (await response.json()) as {
        groups?: DuplicateGroup[];
        error?: string;
      };
      if (!response.ok) throw new Error(body.error ?? "Popis nije učitan.");
      setGroups(body.groups ?? []);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Popis nije učitan.",
      );
    }
  }, []);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setOpen(true);
          void load();
        }}
      >
        Spoji duplikate
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Mogući duplikati</DialogTitle>
            <DialogDescription>
              Profili s istim imenom ili istim brojem telefona. Prije spajanja
              vidjet ćete što se prenosi.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : groups === null ? (
            <LoaderCircle className="mx-auto size-5 animate-spin text-muted-foreground" />
          ) : groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nema profila koji izgledaju kao duplikati.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {groups.map((group) => (
                <li
                  key={group.clients.map((client) => client.id).join(",")}
                  className="flex flex-wrap items-center gap-3 px-4 py-3"
                >
                  <span className="min-w-0 flex-1 text-sm">
                    {group.clients.map((client) => client.name).join(", ")}
                  </span>
                  <Badge variant="neutral">{group.reason}</Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setMerging(group.clients.map((client) => client.id))
                    }
                  >
                    Spoji
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
      {merging && (
        <MergeClientsDialog
          clientIds={merging}
          open
          onOpenChange={(next) => !next && setMerging(null)}
          onMerged={() => {
            setMerging(null);
            void load();
          }}
        />
      )}
    </>
  );
}
