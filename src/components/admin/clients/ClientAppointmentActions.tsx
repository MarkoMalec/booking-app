"use client";

import { useEffect, useMemo, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import {
  CalendarX2,
  CopyPlus,
  LoaderCircle,
  MailPlus,
  Pencil,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ClientBookingDialog } from "~/components/admin/clients/ClientBookingDialog";
import { useAppointmentNotifications } from "~/components/admin/notifications";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";
import { APPOINTMENT_STATUS_LABELS } from "~/lib/dashboard/labels";
import { SELECTABLE_APPOINTMENT_STATUSES } from "~/lib/scheduling/appointmentStatus";

type ServiceOption = {
  id: number;
  name: string;
  workers: { id: number; name: string; customDuration: number }[];
};
type AppointmentActionItem = {
  id: string;
  serviceId: number;
  workerId: number;
  startTime: string;
  description: string;
  status: string;
};
type Slot = { startTime: string; endTime: string; timeZone: string };

export function ClientAppointmentActions({
  appointment,
  client,
  services,
  businessSlug,
  timezone,
}: {
  appointment: AppointmentActionItem;
  client: { id: string; name: string; phone: string; email: string };
  services: ServiceOption[];
  businessSlug: string;
  timezone: string;
}) {
  const cancelled = appointment.status.startsWith("CANCELLED_");
  const serviceName =
    services.find((service) => service.id === appointment.serviceId)?.name ??
    "Termin";
  return (
    <div className="flex flex-wrap gap-1.5">
      <EditAppointmentDialog
        appointment={appointment}
        client={client}
        services={services}
        businessSlug={businessSlug}
        timezone={timezone}
      />
      <ClientBookingDialog
        client={client}
        services={services}
        businessSlug={businessSlug}
        initialServiceId={appointment.serviceId}
        initialWorkerId={appointment.workerId}
        initialDescription={appointment.description}
        closeAfterSave
        trigger={
          <Button variant="outline" size="sm">
            <CopyPlus />
            Ponovi
          </Button>
        }
      />
      {!cancelled && <NotifyClientButton appointmentId={appointment.id} />}
      <CancelAppointmentButton
        appointmentId={appointment.id}
        summary={`${serviceName} · ${formatInTimeZone(appointment.startTime, timezone, "dd.MM.yyyy. HH:mm")}`}
        disabled={cancelled}
      />
    </div>
  );
}

function EditAppointmentDialog({
  appointment,
  client,
  services,
  businessSlug,
  timezone,
}: {
  appointment: AppointmentActionItem;
  client: { id: string; name: string; phone: string; email: string };
  services: ServiceOption[];
  businessSlug: string;
  timezone: string;
}) {
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState(String(appointment.serviceId));
  const [workerId, setWorkerId] = useState(String(appointment.workerId));
  const [date, setDate] = useState(
    formatInTimeZone(appointment.startTime, timezone, "yyyy-MM-dd"),
  );
  const [startTime, setStartTime] = useState(appointment.startTime);
  const [description, setDescription] = useState(appointment.description);
  const [status, setStatus] = useState(appointment.status);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const selectedService = useMemo(
    () => services.find((service) => String(service.id) === serviceId),
    [serviceId, services],
  );

  useEffect(() => {
    if (!open || !serviceId || !workerId || !date) return;
    const controller = new AbortController();
    const load = async () => {
      setLoadingSlots(true);
      try {
        const query = new URLSearchParams({
          businessSlug,
          serviceId,
          workerId,
          date,
          excludeAppointmentId: appointment.id,
        });
        const response = await fetch(
          `/api/appointments/availability?${query}`,
          { signal: controller.signal },
        );
        const body = (await response.json()) as {
          slots?: Slot[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(body.error ?? "Termini se ne mogu učitati.");
        const available = body.slots ?? [];
        const unchangedContext =
          serviceId === String(appointment.serviceId) &&
          workerId === String(appointment.workerId) &&
          date ===
            formatInTimeZone(appointment.startTime, timezone, "yyyy-MM-dd");
        const visibleSlots =
          unchangedContext &&
          !available.some((slot) => slot.startTime === appointment.startTime)
            ? [
                {
                  startTime: appointment.startTime,
                  endTime: appointment.startTime,
                  timeZone: timezone,
                },
                ...available,
              ]
            : available;
        setSlots(visibleSlots);
        setStartTime((current) =>
          visibleSlots.some((slot) => slot.startTime === current)
            ? current
            : "",
        );
      } catch (error) {
        if (!controller.signal.aborted) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Termini se ne mogu učitati.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoadingSlots(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [
    appointment.id,
    appointment.serviceId,
    appointment.startTime,
    appointment.workerId,
    businessSlug,
    date,
    open,
    serviceId,
    timezone,
    workerId,
  ]);

  const reset = () => {
    setServiceId(String(appointment.serviceId));
    setWorkerId(String(appointment.workerId));
    setDate(formatInTimeZone(appointment.startTime, timezone, "yyyy-MM-dd"));
    setStartTime(appointment.startTime);
    setDescription(appointment.description);
    setStatus(appointment.status);
  };

  const save = async () => {
    if (!startTime) return;
    setSaving(true);
    try {
      const response = await fetch("/api/appointments/modify", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: appointment.id,
          clientId: client.id,
          name: client.name,
          phone: client.phone,
          email: client.email,
          serviceId: Number(serviceId),
          workerId: Number(workerId),
          startTime,
          description,
          status,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje termina nije uspjelo.");
      toast.success("Termin je ažuriran.");
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Spremanje termina nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset();
      }}
    >
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Pencil />
        Uredi
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Uredi termin</DialogTitle>
          <DialogDescription>
            Promijenite uslugu, djelatnika, vrijeme, status ili napomenu.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <Field label="Usluga">
            <Select
              value={serviceId}
              onValueChange={(value) => {
                setServiceId(value);
                setWorkerId("");
                setStartTime("");
              }} items={[...services.map((service) => ({ value: String(service.id), label: <>{service.name}</> }))]}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {services.map((service) => (
                  <SelectItem key={service.id} value={String(service.id)}>
                    {service.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Djelatnik">
            <Select
              value={workerId}
              onValueChange={(value) => {
                setWorkerId(value);
                setStartTime("");
              }}
              disabled={!selectedService} items={[...(selectedService?.workers ?? []).map((worker) => ({ value: String(worker.id), label: <>{worker.name} · {worker.customDuration} min</> }))]}
            >
              <SelectTrigger>
                <SelectValue placeholder="Odaberite djelatnika" />
              </SelectTrigger>
              <SelectContent>
                {selectedService?.workers.map((worker) => (
                  <SelectItem key={worker.id} value={String(worker.id)}>
                    {worker.name} · {worker.customDuration} min
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Datum">
            <Input
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setStartTime("");
              }}
            />
          </Field>
          <Field label="Status">
            <Select value={status} onValueChange={setStatus} items={[...SELECTABLE_APPOINTMENT_STATUSES.map((value) => ({ value: value, label: <>{APPOINTMENT_STATUS_LABELS[value] ?? value}</> }))]}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SELECTABLE_APPOINTMENT_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {APPOINTMENT_STATUS_LABELS[value] ?? value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Label className="mb-2 block">Vrijeme</Label>
            <div className="min-h-20 rounded-xl border bg-muted/20 p-3">
              {loadingSlots ? (
                <p className="flex h-14 items-center justify-center text-sm text-muted-foreground">
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Učitavanje…
                </p>
              ) : slots.length ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {slots.map((slot) => (
                    <Button
                      key={slot.startTime}
                      type="button"
                      size="sm"
                      variant={
                        startTime === slot.startTime ? "default" : "outline"
                      }
                      onClick={() => setStartTime(slot.startTime)}
                    >
                      {formatInTimeZone(slot.startTime, slot.timeZone, "HH:mm")}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="flex h-14 items-center justify-center text-sm text-muted-foreground">
                  Nema slobodnih termina.
                </p>
              )}
            </div>
          </div>
          <Field label="Napomena" className="sm:col-span-2">
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
            />
          </Field>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Odustani
          </Button>
          <Button onClick={save} disabled={saving || !startTime}>
            {saving && <LoaderCircle className="animate-spin" />}
            Spremi promjene
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CancelAppointmentButton({
  appointmentId,
  summary,
  disabled,
}: {
  appointmentId: string;
  summary: string;
  disabled: boolean;
}) {
  const router = useRouter();
  const { confirmCancel } = useAppointmentNotifications();

  const cancel = async () => {
    const response = await fetch("/api/appointments/delete", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: appointmentId }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok)
      throw new Error(body.error ?? "Otkazivanje nije uspjelo.");
    toast.success("Termin je otkazan i sačuvan u povijesti.");
    router.refresh();
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={disabled}
      onClick={() =>
        confirmCancel({ appointmentId, summary, onConfirm: cancel })
      }
    >
      <CalendarX2 />
      {disabled ? "Otkazano" : "Otkaži"}
    </Button>
  );
}

function NotifyClientButton({ appointmentId }: { appointmentId: string }) {
  const { notifyChange } = useAppointmentNotifications();
  return (
    <Button
      variant="ghost"
      size="sm"
      title="Pošalji klijentu e-mail o promjeni termina"
      onClick={() => notifyChange({ appointmentId })}
    >
      <MailPlus />
      Obavijesti
    </Button>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-2 block">{label}</Label>
      {children}
    </div>
  );
}
