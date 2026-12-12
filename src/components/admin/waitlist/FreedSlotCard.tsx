"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { plural } from "~/lib/dashboard/labels";
import type { FreedSlotSuggestion } from "~/lib/waitlist/freed";

/** "This slot just opened and these people want it", with the offer one click away. */
export function FreedSlotCard({
  freed,
  timezone,
}: {
  freed: FreedSlotSuggestion;
  timezone: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [first, ...others] = freed.candidates;
  if (!first) return null;
  const start = new Date(freed.startTime);
  const minutes = Math.round(
    (new Date(freed.endTime).getTime() - start.getTime()) / 60_000,
  );
  const when = new Intl.DateTimeFormat("hr-HR", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(start);

  const offer = async (
    candidate: FreedSlotSuggestion["candidates"][number],
  ) => {
    setBusy(true);
    try {
      const response = await fetch(
        `/api/admin/waitlist/${encodeURIComponent(candidate.entryId)}/offer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(candidate.slot),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Ponuda nije poslana.");
      toast.success(`Ponuda je poslana: ${candidate.name}.`);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Ponuda nije poslana.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-wrap items-center gap-3 border-primary/30 px-5 py-4">
      <div className="min-w-64 flex-1">
        <p className="text-sm font-medium">
          Oslobodio se termin: {when} ({minutes} min, {freed.workerName})
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Odgovara za {freed.candidates.length}{" "}
          {plural(freed.candidates.length, "klijenta", "klijenta", "klijenata")}{" "}
          s liste:{" "}
          {freed.candidates.map((candidate) => candidate.name).join(", ")}.
        </p>
      </div>
      <Button
        disabled={busy || !first.hasEmail}
        title={first.hasEmail ? undefined : "Klijent nema e-mail adresu"}
        onClick={() => void offer(first)}
      >
        Ponudi: {first.name}
      </Button>
      {others.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={busy}>
              Odaberi drugoga
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {others.map((candidate) => (
              <DropdownMenuItem
                key={candidate.entryId}
                disabled={!candidate.hasEmail}
                onSelect={() => void offer(candidate)}
              >
                {candidate.name}
                {!candidate.hasEmail && " (bez e-maila)"}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </Card>
  );
}
