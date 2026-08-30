"use client";

import { useEffect, useState } from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { CalendarSync, LoaderCircle, PencilLine, Send } from "lucide-react";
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
import type { NotifyChangeRequest } from "./AppointmentNotifications";

type AppointmentSummary = {
  recipientEmail: string | null;
  customerName: string;
  startTime: string;
  endTime: string;
  timeZone: string;
  serviceName: string;
  workerName: string;
  segmentCount: number;
};

type Mode = "CURRENT" | "CUSTOM";

const LOCAL_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

/**
 * Sends the "booking changed" template on purpose — either describing the
 * appointment as it is stored now, or describing a new appointment the staff
 * member types in. Never triggered by a drag in the scheduler.
 */
export function NotifyClientChangeDialog({
  request,
  onClose,
}: {
  request: NotifyChangeRequest | null;
  onClose: () => void;
}) {
  const [summary, setSummary] = useState<AppointmentSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState<Mode>("CURRENT");
  const [form, setForm] = useState({
    start: "",
    end: "",
    serviceName: "",
    workerName: "",
  });

  const appointmentId = request?.appointmentId ?? null;

  useEffect(() => {
    if (!appointmentId) return;
    const controller = new AbortController();
    setSummary(null);
    setMode("CURRENT");
    setLoading(true);
    const load = async () => {
      try {
        const response = await fetch(
          `/api/admin/appointments/notify?appointmentId=${encodeURIComponent(appointmentId)}`,
          { signal: controller.signal },
        );
        const body = (await response.json()) as AppointmentSummary & {
          error?: string;
        };
        if (!response.ok)
          throw new Error(body.error ?? "Podaci o terminu nisu dostupni.");
        setSummary(body);
        setForm({
          start: formatInTimeZone(
            body.startTime,
            body.timeZone,
            LOCAL_INPUT_FORMAT,
          ),
          end: formatInTimeZone(body.endTime, body.timeZone, LOCAL_INPUT_FORMAT),
          serviceName: body.serviceName,
          workerName: body.workerName,
        });
      } catch (error) {
        if (!controller.signal.aborted) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Podaci o terminu nisu dostupni.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [appointmentId]);

  const customIsComplete =
    form.start.length > 0 &&
    form.end.length > 0 &&
    form.serviceName.trim().length > 0 &&
    form.workerName.trim().length > 0;
  const canSend =
    Boolean(summary?.recipientEmail) &&
    !sending &&
    !loading &&
    (mode === "CURRENT" || customIsComplete);

  const send = async () => {
    if (!appointmentId || !summary) return;
    setSending(true);
    try {
      const response = await fetch("/api/admin/appointments/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          mode,
          ...(mode === "CUSTOM"
            ? {
                override: {
                  startTime: fromZonedTime(
                    form.start,
                    summary.timeZone,
                  ).toISOString(),
                  endTime: fromZonedTime(
                    form.end,
                    summary.timeZone,
                  ).toISOString(),
                  serviceName: form.serviceName.trim(),
                  workerName: form.workerName.trim(),
                },
              }
            : {}),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Slanje nije uspjelo.");
      toast.success(`Obavijest je poslana na ${summary.recipientEmail}.`);
      request?.onSent?.();
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Slanje nije uspjelo.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={Boolean(request)}
      onOpenChange={(open) => {
        if (!open && !sending) onClose();
      }}
    >
      {/* Opens from inside the scheduler's event editor, which renders on a
          fixed layer at z-index 2147483000. */}
      <DialogContent
        className="z-[2147483001] max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-xl"
        overlayClassName="z-[2147483001]"
      >
        <DialogHeader>
          <DialogTitle>Obavijesti klijenta o promjeni</DialogTitle>
          <DialogDescription>
            {loading
              ? "Učitavanje termina…"
              : summary
                ? `Prima ${summary.customerName}${
                    summary.recipientEmail ? ` · ${summary.recipientEmail}` : ""
                  }`
                : "Termin nije dostupan."}
          </DialogDescription>
        </DialogHeader>

        {summary && !summary.recipientEmail && (
          <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            Ovaj termin nema spremljenu e-mail adresu klijenta, pa obavijest nije
            moguće poslati.
          </p>
        )}

        <div className="space-y-2">
          <ModeOption
            active={mode === "CURRENT"}
            icon={<CalendarSync className="size-4" />}
            title="Pošalji trenutne podatke o terminu"
            description="Termin je već izmijenjen — klijent dobiva ono što je sada spremljeno."
            onSelect={() => setMode("CURRENT")}
          />
          <ModeOption
            active={mode === "CUSTOM"}
            icon={<PencilLine className="size-4" />}
            title="Upiši nove podatke ručno"
            description="Termin još nije izmijenjen — upišite novo vrijeme koje klijent treba vidjeti."
            onSelect={() => setMode("CUSTOM")}
          />
        </div>

        {mode === "CUSTOM" && summary && (
          <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="notify-start">Novi početak</Label>
              <Input
                id="notify-start"
                type="datetime-local"
                required
                value={form.start}
                onChange={(event) =>
                  setForm({ ...form, start: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notify-end">Novi završetak</Label>
              <Input
                id="notify-end"
                type="datetime-local"
                required
                value={form.end}
                onChange={(event) =>
                  setForm({ ...form, end: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notify-service">Usluga</Label>
              <Input
                id="notify-service"
                required
                value={form.serviceName}
                onChange={(event) =>
                  setForm({ ...form, serviceName: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notify-worker">Djelatnik</Label>
              <Input
                id="notify-worker"
                required
                value={form.workerName}
                onChange={(event) =>
                  setForm({ ...form, workerName: event.target.value })
                }
              />
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Poruka usporedno prikazuje trenutačno spremljeni termin kao
              prijašnji i ove podatke kao novi. Sam termin u rasporedu ostaje
              nepromijenjen.
              {summary.segmentCount > 1
                ? " Rezervacija ima više usluga — ručni unos ih sažima u jednu."
                : ""}
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" disabled={sending} onClick={onClose}>
            Odustani
          </Button>
          <Button disabled={!canSend} onClick={() => void send()}>
            {sending ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            Pošalji obavijest
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ModeOption({
  active,
  icon,
  title,
  description,
  onSelect,
}: {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  description: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
        active
          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
          : "hover:border-primary/40"
      }`}
    >
      <span className={active ? "mt-0.5 text-primary" : "mt-0.5 text-muted-foreground"}>
        {icon}
      </span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
    </button>
  );
}
