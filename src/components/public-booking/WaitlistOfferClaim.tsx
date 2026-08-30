"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { PublicWaitlistOfferDto } from "~/lib/waitlist/contracts";

/**
 * The claim page.
 *
 * The deadline is counted down live, because "you have 28 minutes" is the whole
 * reason this e-mail works — and because a link opened an hour later must say
 * so plainly rather than failing on submit.
 */

type Outcome =
  | { kind: "IDLE" }
  | { kind: "DECLINED" }
  | { kind: "ERROR"; message: string };

function remainingLabel(msLeft: number) {
  const minutes = Math.floor(msLeft / 60_000);
  if (minutes >= 120) return `još ${Math.round(minutes / 60)} sati`;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `još ${hours} h ${rest} min`;
  }
  if (minutes >= 1) return `još ${minutes} min`;
  return "manje od minute";
}

export function WaitlistOfferClaim({
  offer: initialOffer,
  token,
  declineRequested,
}: {
  offer: PublicWaitlistOfferDto;
  token: string;
  /** The e-mail's "I don't need it" link lands here with the answer ready. */
  declineRequested: boolean;
}) {
  const router = useRouter();
  const [working, setWorking] = useState<"ACCEPT" | "DECLINE" | null>(null);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "IDLE" });
  const [now, setNow] = useState(() => Date.now());

  const expiresAt = useMemo(
    () => new Date(initialOffer.offer.expiresAt).getTime(),
    [initialOffer.offer.expiresAt],
  );
  const msLeft = expiresAt - now;
  const claimable = initialOffer.offer.claimable && msLeft > 0;

  useEffect(() => {
    if (!initialOffer.offer.claimable) return;
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [initialOffer.offer.claimable]);

  const respond = async (action: "ACCEPT" | "DECLINE") => {
    setWorking(action);
    setOutcome({ kind: "IDLE" });
    try {
      const response = await fetch(
        `/api/v1/public/waitlist/offers/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const body = (await response.json()) as {
        confirmationUrl?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(body.error ?? "Odgovor nije moguće spremiti.");
      }
      if (action === "ACCEPT" && body.confirmationUrl) {
        const url = new URL(body.confirmationUrl);
        router.push(`${url.pathname}${url.search}`);
        return;
      }
      setOutcome({ kind: "DECLINED" });
    } catch (error) {
      setOutcome({
        kind: "ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Odgovor nije moguće spremiti.",
      });
    } finally {
      setWorking(null);
    }
  };

  if (outcome.kind === "DECLINED") {
    return (
      <div className="rounded-lg border bg-muted/30 p-5">
        <p className="font-medium">Hvala na odgovoru.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Termin smo ponudili sljedećem klijentu. Vi ostajete na listi čekanja i
          javit ćemo vam se čim se oslobodi nešto drugo iz vašeg zahtjeva.
        </p>
      </div>
    );
  }

  if (!claimable) {
    return (
      <div className="rounded-lg border bg-muted/30 p-5">
        <p className="font-medium">Ovaj termin više nije na raspolaganju</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {initialOffer.offer.status === "ACCEPTED"
            ? "Termin je potvrđen."
            : "Rok za potvrdu je istekao ili je termin u međuvremenu preuzet. Ostajete na listi čekanja i javit ćemo vam se za sljedeći slobodan termin."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
        <p className="text-sm font-medium">
          Potvrdite u sljedećih {remainingLabel(msLeft)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Nakon toga termin ide sljedećem klijentu na listi čekanja.
        </p>
      </div>

      {outcome.kind === "ERROR" && (
        <p className="text-sm text-red-600">{outcome.message}</p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          className="sm:flex-1"
          disabled={working !== null}
          onClick={() => void respond("ACCEPT")}
        >
          {working === "ACCEPT" && <LoaderCircle className="animate-spin" />}
          Potvrdi termin
        </Button>
        <Button
          variant="outline"
          className="sm:flex-1"
          disabled={working !== null}
          onClick={() => void respond("DECLINE")}
        >
          {working === "DECLINE" && <LoaderCircle className="animate-spin" />}
          Ne trebam ovaj termin
        </Button>
      </div>
      {declineRequested && (
        <p className="text-xs text-muted-foreground">
          Otvorili ste poveznicu „Ne trebam ovaj termin“. Potvrdite odbijanje
          gumbom iznad — ništa još nije poslano.
        </p>
      )}
    </div>
  );
}
