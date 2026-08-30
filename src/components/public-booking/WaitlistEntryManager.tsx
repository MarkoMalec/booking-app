"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";

/** "Take me off the list" — the unsubscribe half of the joined e-mail. */
export function WaitlistEntryManager({
  token,
  open,
}: {
  token: string;
  /** Only an open request can be withdrawn. */
  open: boolean;
}) {
  const [working, setWorking] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || cancelled) {
    return cancelled ? (
      <div className="rounded-lg border bg-muted/30 p-5">
        <p className="font-medium">Prijava je uklonjena</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Više vam nećemo slati obavijesti o oslobođenim terminima. Uvijek se
          možete prijaviti ponovno.
        </p>
      </div>
    ) : null;
  }

  const cancel = async () => {
    setWorking(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/public/waitlist/entries/${encodeURIComponent(token)}`,
        { method: "DELETE" },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Prijavu nije moguće ukloniti.");
      }
      setCancelled(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Prijavu nije moguće ukloniti.",
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button variant="outline" disabled={working} onClick={() => void cancel()}>
        {working && <LoaderCircle className="animate-spin" />}
        Ukloni me s liste čekanja
      </Button>
    </div>
  );
}
