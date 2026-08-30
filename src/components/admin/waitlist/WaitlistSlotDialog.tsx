"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, LoaderCircle, MailCheck } from "lucide-react";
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
import { Switch } from "~/components/ui/switch";
import type { PublicAvailabilitySlotDto } from "~/lib/public-booking/contracts";
import type { WaitlistRow } from "./types";

/**
 * "Which slot, and how?"
 *
 * The slots come from the server every time the dialog opens -- never from the
 * table -- because a waiting list is only worth anything if what it offers is
 * still free at the moment it is offered.
 */
export function WaitlistSlotDialog({
  entry,
  timezone,
  onClose,
}: {
  entry: WaitlistRow | null;
  timezone: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [slots, setSlots] = useState<PublicAvailabilitySlotDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [working, setWorking] = useState<"OFFER" | "BOOK" | null>(null);
  const [notifyClient, setNotifyClient] = useState(true);

  useEffect(() => {
    if (!entry) return;
    const controller = new AbortController();
    setSlots([]);
    setSelected(null);
    setError(null);
    setNotifyClient(true);
    setLoading(true);
    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/waitlist/${encodeURIComponent(entry.id)}/matches`,
          { signal: controller.signal },
        );
        const body = (await response.json()) as {
          slots?: PublicAvailabilitySlotDto[];
          error?: string;
        };
        if (!response.ok) {
          throw new Error(body.error ?? "Termine nije moguće učitati.");
        }
        setSlots(body.slots ?? []);
        setSelected(body.slots?.[0]?.startTime ?? null);
      } catch (failure) {
        if (controller.signal.aborted) return;
        setError(
          failure instanceof Error
            ? failure.message
            : "Termine nije moguće učitati.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [entry]);

  const chosen = slots.find((slot) => slot.startTime === selected) ?? null;

  const act = async (action: "OFFER" | "BOOK") => {
    if (!entry || !chosen) return;
    setWorking(action);
    try {
      const response = await fetch(
        `/api/admin/waitlist/${encodeURIComponent(entry.id)}/${action === "OFFER" ? "offer" : "book"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startTime: chosen.startTime,
            workerId: chosen.workerId,
            ...(action === "BOOK" ? { notifyClient } : {}),
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Radnju nije moguće dovršiti.");
      }
      toast.success(
        action === "OFFER"
          ? "Ponuda je poslana klijentu."
          : "Termin je rezerviran.",
      );
      onClose();
      router.refresh();
    } catch (failure) {
      toast.error(
        failure instanceof Error
          ? failure.message
          : "Radnju nije moguće dovršiti.",
      );
    } finally {
      setWorking(null);
    }
  };

  const formatter = new Intl.DateTimeFormat("hr-HR", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });

  return (
    <Dialog
      open={Boolean(entry)}
      onOpenChange={(open) => {
        if (!open && working === null) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ponudi termin — {entry?.name}</DialogTitle>
          <DialogDescription>
            {entry?.serviceNames.join(" + ")} ·{" "}
            {entry?.workerName ?? "bilo tko slobodan"}. Prikazani su samo
            termini koji stvarno stanu u traženo razdoblje.
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            <LoaderCircle className="mx-auto mb-2 size-5 animate-spin" />
            Tražimo slobodne termine…
          </p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {!loading && !error && slots.length === 0 && (
          <div className="rounded-xl border border-dashed p-6 text-center">
            <p className="font-medium">Trenutačno nema odgovarajućeg termina</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Klijent ostaje na listi — javit ćemo mu se automatski čim se nešto
              oslobodi u njegovom razdoblju.
            </p>
          </div>
        )}

        {slots.length > 0 && (
          <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {slots.map((slot) => {
              const active = slot.startTime === selected;
              return (
                <button
                  key={`${slot.workerId}-${slot.startTime}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(slot.startTime)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                    active
                      ? "border-primary bg-primary/10 font-medium"
                      : "hover:bg-muted/60"
                  }`}
                >
                  {formatter.format(new Date(slot.startTime))}
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {slot.totalServiceMinutes} min
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {chosen && (
          <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
            <span className="flex items-start gap-3">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-medium">
                  Pošalji potvrdu pri izravnoj rezervaciji
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Vrijedi za „Rezerviraj odmah“. Ponuda se klijentu šalje uvijek.
                </span>
              </span>
            </span>
            <Switch checked={notifyClient} onCheckedChange={setNotifyClient} />
          </label>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose} disabled={working !== null}>
            Zatvori
          </Button>
          <Button
            variant="outline"
            disabled={!chosen || working !== null || !entry?.email}
            onClick={() => void act("OFFER")}
            title={
              entry?.email
                ? undefined
                : "Klijent nema e-mail adresu, pa mu ponudu ne možemo poslati."
            }
          >
            {working === "OFFER" ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <MailCheck />
            )}
            Pošalji ponudu
          </Button>
          <Button
            disabled={!chosen || working !== null}
            onClick={() => void act("BOOK")}
          >
            {working === "BOOK" ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <CalendarCheck />
            )}
            Rezerviraj odmah
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
