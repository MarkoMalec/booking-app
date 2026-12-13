"use client";

import { useEffect, useMemo, useState, type ReactElement } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarPlus, CopyPlus, LoaderCircle, Repeat2 } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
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
import { buildRecurringStarts } from "~/lib/clients/recurrence";

type ServiceOption = {
  id: number;
  name: string;
  workers: { id: number; name: string; customDuration: number }[];
};
type Slot = { startTime: string; endTime: string; timeZone: string };

const REPEAT_ITEMS = {
  "0": "Ne ponavlja se",
  "1": "Svaki tjedan",
  "2": "Svaka 2 tjedna",
  "4": "Svaka 4 tjedna",
};
const OCCURRENCE_COUNTS = [2, 3, 4, 5, 6, 8, 10, 12];

export function ClientBookingDialog({
  client,
  services,
  businessSlug,
  initialServiceId,
  initialWorkerId,
  trigger,
  closeAfterSave = false,
  initialDescription = "",
}: {
  client: { id: string; name: string; phone: string; email: string };
  services: ServiceOption[];
  businessSlug: string;
  initialServiceId?: number;
  initialWorkerId?: number;
  trigger?: ReactElement;
  closeAfterSave?: boolean;
  initialDescription?: string;
}) {
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState(
    initialServiceId ? String(initialServiceId) : "",
  );
  const [workerId, setWorkerId] = useState(
    initialWorkerId ? String(initialWorkerId) : "",
  );
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [description, setDescription] = useState(initialDescription);
  const [repeatEvery, setRepeatEvery] = useState("0");
  const [occurrenceCount, setOccurrenceCount] = useState("4");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const selectedService = useMemo(
    () => services.find((service) => String(service.id) === serviceId),
    [serviceId, services],
  );

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setServiceId(initialServiceId ? String(initialServiceId) : "");
    setWorkerId(initialWorkerId ? String(initialWorkerId) : "");
    setDate("");
    setStartTime("");
    setDescription(initialDescription);
    setRepeatEvery("0");
    setOccurrenceCount("4");
    setSlots([]);
  };

  useEffect(() => {
    if (!serviceId || !workerId || !date) {
      setSlots([]);
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      setLoadingSlots(true);
      setStartTime("");
      try {
        const query = new URLSearchParams({
          businessSlug,
          serviceId,
          workerId,
          date,
        });
        const response = await fetch(
          `/api/appointments/availability?${query}`,
          {
            signal: controller.signal,
          },
        );
        const body = (await response.json()) as {
          slots?: Slot[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(body.error ?? "Termini se ne mogu učitati.");
        setSlots(body.slots ?? []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setSlots([]);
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
  }, [businessSlug, date, serviceId, workerId]);

  const book = async () => {
    if (!serviceId || !workerId || !startTime) return;
    setSaving(true);
    try {
      const selectedSlot = slots.find((slot) => slot.startTime === startTime);
      if (!selectedSlot) throw new Error("Odabrani termin više nije dostupan.");
      const weeks = Number(repeatEvery);
      const count = weeks ? Number(occurrenceCount) : 1;
      const occurrenceStarts = buildRecurringStarts({
        firstStart: selectedSlot.startTime,
        timezone: selectedSlot.timeZone,
        intervalWeeks: weeks,
        count,
      });
      let created = 0;
      const failures: string[] = [];
      for (const occurrenceStart of occurrenceStarts) {
        const response = await fetch("/api/appointments/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: client.id,
            name: client.name,
            phone: client.phone,
            email: client.email,
            serviceId: Number(serviceId),
            workerId: Number(workerId),
            startTime: occurrenceStart,
            description,
          }),
        });
        await response.json();
        if (response.ok) created += 1;
        else
          failures.push(
            formatInTimeZone(
              occurrenceStart,
              selectedSlot.timeZone,
              "dd.MM.yyyy.",
            ),
          );
      }
      if (!created) {
        throw new Error(
          "Nijedan od odabranih termina nije moguće rezervirati.",
        );
      }
      if (failures.length) {
        toast.error(
          `${created} termina je kreirano. Zauzeti datumi: ${failures.join(", ")}.`,
        );
      } else {
        toast.success(
          created === 1
            ? "Termin je rezerviran."
            : `Kreirano je ${created} ponavljajućih termina.`,
        );
      }
      setStartTime("");
      setDescription("");
      setSlots((current) =>
        current.filter((slot) => slot.startTime !== startTime),
      );
      router.refresh();
      if (closeAfterSave || count > 1) setOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Rezervacija nije uspjela.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={trigger ?? (
                    <Button>
                      <CalendarPlus />
                      Novi termin
                    </Button>
                  )} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {initialServiceId ? "Ponovi termin" : "Rezerviraj termin"} za{" "}
            {client.name}
          </DialogTitle>
          <DialogDescription>
            Odaberite prvi slobodan termin, a zatim ga po želji ponovite u
            pravilnim tjednim razmacima.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <Field label="Usluga">
            <Select
              items={Object.fromEntries(
                services.map((service) => [String(service.id), service.name]),
              )}
              value={serviceId}
              onValueChange={(value) => {
                setServiceId(value ?? "");
                setWorkerId("");
                setStartTime("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Odaberite uslugu" />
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
              items={Object.fromEntries(
                (selectedService?.workers ?? []).map((worker) => [
                  String(worker.id),
                  `${worker.name} · ${worker.customDuration} min`,
                ]),
              )}
              value={workerId}
              onValueChange={(value) => setWorkerId(value ?? "")}
              disabled={!selectedService}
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
          <Field label="Datum" className="sm:col-span-2">
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <div className="sm:col-span-2">
            <Label className="mb-2 block">Slobodno vrijeme</Label>
            <div className="min-h-24 rounded-xl border bg-muted/20 p-3">
              {loadingSlots ? (
                <div className="flex h-20 items-center justify-center text-sm text-muted-foreground">
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Učitavanje termina…
                </div>
              ) : !date || !workerId ? (
                <div className="flex h-20 items-center justify-center text-sm text-muted-foreground">
                  Prvo odaberite uslugu, djelatnika i datum.
                </div>
              ) : slots.length === 0 ? (
                <div className="flex h-20 items-center justify-center text-sm text-muted-foreground">
                  Nema slobodnih termina za ovaj datum.
                </div>
              ) : (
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
                      {new Intl.DateTimeFormat("hr-HR", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: slot.timeZone,
                      }).format(new Date(slot.startTime))}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Field label="Ponavljanje">
            <Select
              items={REPEAT_ITEMS}
              value={repeatEvery}
              onValueChange={(value) => setRepeatEvery(value ?? "0")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(REPEAT_ITEMS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Broj termina">
            <Select
              items={Object.fromEntries(
                OCCURRENCE_COUNTS.map((count) => [String(count), String(count)]),
              )}
              value={occurrenceCount}
              onValueChange={(value) => setOccurrenceCount(value ?? "2")}
              disabled={repeatEvery === "0"}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OCCURRENCE_COUNTS.map((count) => (
                  <SelectItem key={count} value={String(count)}>
                    {count}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Napomena za termin" className="sm:col-span-2">
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              placeholder="Opcionalno"
            />
          </Field>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Zatvori
          </Button>
          <Button onClick={book} disabled={saving || !startTime}>
            {saving ? (
              <LoaderCircle className="animate-spin" />
            ) : repeatEvery === "0" ? (
              <CopyPlus />
            ) : (
              <Repeat2 />
            )}
            {repeatEvery === "0" ? "Rezerviraj termin" : "Kreiraj seriju"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
