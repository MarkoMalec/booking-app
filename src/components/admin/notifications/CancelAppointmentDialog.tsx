"use client";

import { useEffect, useState } from "react";
import { Hourglass, LoaderCircle, MailCheck } from "lucide-react";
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
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { useTaskCenter } from "~/components/task-center";
import {
  loadAppointmentRecipient,
  sendAppointmentNotification,
} from "~/lib/notifications/appointmentNotify";
import type { CancelRequest } from "./AppointmentNotifications";

/**
 * Shared "are you sure?" step for every cancel/delete action.
 *
 * The cancellation itself belongs to the caller; the e-mail belongs here. It
 * leaves as a tracked task rather than inside the delete request, so the staff
 * member sees whether the client was actually reached instead of being told
 * "obaviješten" the moment the appointment disappears.
 */
export function CancelAppointmentDialog({
  request,
  notifyByDefault,
  onClose,
}: {
  request: CancelRequest | null;
  notifyByDefault: boolean;
  onClose: () => void;
}) {
  const { track } = useTaskCenter();
  const [notifyClient, setNotifyClient] = useState(notifyByDefault);
  const [reason, setReason] = useState("");
  const [working, setWorking] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [recipientKnown, setRecipientKnown] = useState(false);

  const appointmentId = request?.appointmentId ?? null;

  useEffect(() => {
    if (request) {
      setNotifyClient(notifyByDefault);
      setReason("");
    }
  }, [request, notifyByDefault]);

  // What the freed slot is worth, and whether the client can be told at all.
  // "3 clients are waiting for this" is what makes staff comfortable letting
  // the cancellation go through; a missing e-mail address is what stops them
  // believing a notification was sent when none could be.
  useEffect(() => {
    setWaiting(0);
    setRecipient(null);
    setRecipientKnown(false);
    if (!appointmentId) return;
    const controller = new AbortController();

    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/waitlist/waiting?appointmentId=${encodeURIComponent(appointmentId)}`,
          { signal: controller.signal },
        );
        if (!response.ok) return;
        const body = (await response.json()) as { waiting?: number };
        setWaiting(body.waiting ?? 0);
      } catch {
        // A missing hint must never block a cancellation.
      }
    })();

    void (async () => {
      try {
        const summary = await loadAppointmentRecipient(
          appointmentId,
          controller.signal,
        );
        setRecipient(summary.recipientEmail);
        setRecipientKnown(true);
      } catch {
        // Could not ask. Leave the switch alone rather than claiming the
        // client has no address — the send itself reports the real fault.
      }
    })();

    return () => controller.abort();
  }, [appointmentId]);

  const canNotify = !recipientKnown || Boolean(recipient);
  const willNotify = notifyClient && canNotify;

  const confirm = async () => {
    if (!request) return;
    setWorking(true);
    try {
      await request.onConfirm();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Otkazivanje nije uspjelo.",
      );
      setWorking(false);
      return;
    }
    setWorking(false);
    onClose();

    if (!willNotify) return;
    const trimmedReason = reason.trim();
    void track(
      () =>
        sendAppointmentNotification(request.appointmentId, {
          template: "CANCELLED",
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        }),
      {
        title: "Obavijest o otkazivanju",
        detail: recipient ?? undefined,
        retryable: true,
      },
    );
  };

  return (
    <Dialog
      open={Boolean(request)}
      onOpenChange={(open) => {
        if (!open && !working) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Otkazati termin?</DialogTitle>
          <DialogDescription>
            {request?.summary ? `${request.summary}. ` : ""}Termin oslobađa
            vrijeme u rasporedu, ali ostaje sačuvan u povijesti klijenta.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {waiting > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3">
              <Hourglass className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-sm">
                {waiting === 1
                  ? "1 klijent s liste čekanja"
                  : `${waiting} klijenata s liste čekanja`}{" "}
                traži termin u ovom razdoblju. Čim otkažete, provjerit ćemo kome
                oslobođeni termin stvarno odgovara i javiti se umjesto vas.
              </p>
            </div>
          )}
          <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
            <span className="flex items-start gap-3">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-medium">
                  Obavijesti klijenta e-mailom
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {canNotify
                    ? "Šalje predložak „Rezervacija otkazana“ na e-mail iz termina."
                    : "Ovaj termin nema spremljenu e-mail adresu klijenta."}
                </span>
              </span>
            </span>
            <Switch
              checked={willNotify}
              disabled={!canNotify}
              onCheckedChange={setNotifyClient}
            />
          </label>

          {willNotify && (
            <div className="space-y-2">
              <Label htmlFor="cancel-reason">Razlog (nije obavezno)</Label>
              <Input
                id="cancel-reason"
                value={reason}
                maxLength={200}
                placeholder="npr. Djelatnica je nenadano spriječena."
                onChange={(event) => setReason(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Prikazuje se klijentu u poruci. Ostavite prazno za neutralan
                ton.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" disabled={working} onClick={onClose}>
            Odustani
          </Button>
          <Button
            variant="destructive"
            disabled={working}
            onClick={() => void confirm()}
          >
            {working && <LoaderCircle className="animate-spin" />}
            {willNotify ? "Otkaži i obavijesti" : "Otkaži termin"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
