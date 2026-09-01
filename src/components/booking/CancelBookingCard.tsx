"use client";

import { useState } from "react";
import type { PublicConfirmationDto } from "~/lib/public-booking/contracts";

/**
 * The client calling off their own visit, from the link they already hold.
 *
 * Deliberately two taps: cancelling gives the chair away and there is no undo
 * on this page, so a stray tap on a phone must not do it. When the salon does
 * not allow it, or the visit is too close, the card says so and offers the
 * phone number instead of hiding a dead button.
 */

type Cancellation = PublicConfirmationDto["cancellation"];

function deadlineSentence(deadline: string | null, timezone: string) {
  if (!deadline) return null;
  return `Otkazivanje putem poveznice moguće je do ${new Intl.DateTimeFormat(
    "hr-HR",
    { dateStyle: "long", timeStyle: "short", timeZone: timezone },
  ).format(new Date(deadline))}.`;
}

const BLOCKED_MESSAGES: Record<NonNullable<Cancellation["reason"]>, string> = {
  DISABLED: "Za otkazivanje ili izmjenu termina javite se salonu.",
  TOO_LATE:
    "Termin je preblizu da biste ga otkazali sami. Nazovite salon i dogovorit ćete se.",
  PASSED: "Ovaj je termin već prošao.",
  ALREADY_CANCELLED: "Ovaj je termin otkazan.",
};

export function CancelBookingCard({
  token,
  cancellation,
  timezone,
  contactPhone,
}: {
  token: string;
  cancellation: Cancellation;
  timezone: string;
  contactPhone: string | null;
}) {
  const [confirming, setConfirming] = useState(false);
  const [cancelled, setCancelled] = useState(
    cancellation.reason === "ALREADY_CANCELLED",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (cancelled) {
    return (
      <div className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 p-5">
        <p className="font-medium">Termin je otkazan.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Salon je obaviješten. Ako ste se predomislili, rezervirajte novi
          termin
          {contactPhone ? " ili nas nazovite." : "."}
        </p>
      </div>
    );
  }

  if (!cancellation.allowed) {
    const reason = cancellation.reason;
    return (
      <p className="mt-5 text-sm text-muted-foreground">
        {reason ? BLOCKED_MESSAGES[reason] : null}{" "}
        {contactPhone && (
          <a className="text-primary underline" href={`tel:${contactPhone}`}>
            {contactPhone}
          </a>
        )}
      </p>
    );
  }

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/public/confirmations/${encodeURIComponent(token)}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Otkazivanje nije uspjelo.");
      }
      setCancelled(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Otkazivanje nije uspjelo.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 border-t pt-5">
      {confirming ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5">
          <p className="font-medium">Sigurno otkazujete ovaj termin?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Termin se oslobađa odmah i ne možete ga vratiti s ove stranice.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void cancel()}
              disabled={busy}
              className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground disabled:opacity-60"
            >
              {busy ? "Otkazujem…" : "Da, otkaži termin"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="rounded-md border px-4 py-2 text-sm font-medium"
            >
              Zadrži termin
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="text-sm font-medium text-destructive underline"
          >
            Otkaži termin
          </button>
          <p className="mt-1 text-xs text-muted-foreground">
            {deadlineSentence(cancellation.deadline, timezone)}
          </p>
        </>
      )}
    </div>
  );
}
