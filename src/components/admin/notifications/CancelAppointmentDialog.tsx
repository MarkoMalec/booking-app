"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, MailCheck } from "lucide-react";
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
import type { CancelRequest } from "./AppointmentNotifications";

/** Shared "are you sure?" step for every cancel/delete action. */
export function CancelAppointmentDialog({
  request,
  notifyByDefault,
  onClose,
}: {
  request: CancelRequest | null;
  notifyByDefault: boolean;
  onClose: () => void;
}) {
  const [notifyClient, setNotifyClient] = useState(notifyByDefault);
  const [reason, setReason] = useState("");
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (request) {
      setNotifyClient(notifyByDefault);
      setReason("");
    }
  }, [request, notifyByDefault]);

  const confirm = async () => {
    if (!request) return;
    setWorking(true);
    try {
      await request.onConfirm({ notifyClient, reason: reason.trim() });
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Otkazivanje nije uspjelo.",
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <Dialog
      open={Boolean(request)}
      onOpenChange={(open) => {
        if (!open && !working) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Otkazati termin?</DialogTitle>
          <DialogDescription>
            {request?.summary ? `${request.summary}. ` : ""}Termin oslobađa
            vrijeme u rasporedu, ali ostaje sačuvan u povijesti klijenta.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
            <span className="flex items-start gap-3">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-medium">
                  Obavijesti klijenta e-mailom
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Šalje predložak „Rezervacija otkazana“ na e-mail iz termina.
                </span>
              </span>
            </span>
            <Switch checked={notifyClient} onCheckedChange={setNotifyClient} />
          </label>

          {notifyClient && (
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
                Prikazuje se klijentu u poruci. Ostavite prazno za neutralan ton.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={working} onClick={onClose}>
            Odustani
          </Button>
          <Button
            variant="destructive"
            disabled={working}
            onClick={() => void confirm()}
          >
            {working && <LoaderCircle className="animate-spin" />}
            {notifyClient ? "Otkaži i obavijesti" : "Otkaži termin"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
