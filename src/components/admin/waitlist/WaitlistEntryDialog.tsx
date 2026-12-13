"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus } from "lucide-react";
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
import {
  WEEKDAY_OPTIONS,
  type WaitlistServiceOption,
  type WaitlistWorkerOption,
} from "./types";

/**
 * Staff adding the request a client just made on the phone.
 *
 * The same window a client fills in online, because the engine matches both the
 * same way: anything staff could enter here that the online form cannot express
 * would simply never be matched.
 */

const ANY_WORKER = "any";

function today() {
  return new Date().toISOString().slice(0, 10);
}

function shiftDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function WaitlistEntryDialog({
  services,
  workers,
}: {
  services: WaitlistServiceOption[];
  workers: WaitlistWorkerOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serviceIds, setServiceIds] = useState<number[]>([]);
  const [workerId, setWorkerId] = useState(ANY_WORKER);
  const [earliestDate, setEarliestDate] = useState(today);
  const [latestDate, setLatestDate] = useState(() => shiftDays(today(), 13));
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [earliestTime, setEarliestTime] = useState("");
  const [latestTime, setLatestTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");

  const reset = () => {
    setServiceIds([]);
    setWorkerId(ANY_WORKER);
    setEarliestDate(today());
    setLatestDate(shiftDays(today(), 13));
    setDaysOfWeek([]);
    setEarliestTime("");
    setLatestTime("");
    setName("");
    setPhone("");
    setEmail("");
    setNote("");
  };

  const toggleService = (id: number) =>
    setServiceIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );

  const submit = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds,
          workerId: workerId === ANY_WORKER ? null : Number(workerId),
          earliestDate,
          latestDate,
          daysOfWeek,
          earliestTime: earliestTime || null,
          latestTime: latestTime || null,
          name,
          phone,
          email,
          note,
        }),
      });
      const body = (await response.json()) as {
        alreadyOnList?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(body.error ?? "Prijavu nije moguće spremiti.");
      }
      toast.success(
        body.alreadyOnList
          ? "Klijent je već na listi za ovo razdoblje."
          : "Klijent je dodan na listu čekanja.",
      );
      setOpen(false);
      reset();
      router.refresh();
    } catch (failure) {
      toast.error(
        failure instanceof Error
          ? failure.message
          : "Prijavu nije moguće spremiti.",
      );
    } finally {
      setSaving(false);
    }
  };

  const canSave =
    serviceIds.length > 0 &&
    name.trim().length > 0 &&
    latestDate >= earliestDate &&
    (email.includes("@") || phone.trim().length >= 5);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) setOpen(next);
      }}
    >
      <DialogTrigger render={<Button />}>
        <Plus />
        Dodaj na listu
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nova prijava na listu čekanja</DialogTitle>
          <DialogDescription>
            Zabilježite što klijent traži i u kojem razdoblju. Javit ćemo mu se
            automatski čim se termin oslobodi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Usluge</Label>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {services.map((service) => {
                const active = serviceIds.includes(service.id);
                return (
                  <button
                    key={service.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleService(service.id)}
                    className={`h-9 rounded-lg border px-3 text-sm transition ${
                      active
                        ? "border-primary bg-primary/10 font-medium"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    {service.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="waitlist-worker">Djelatnik</Label>
            <Select value={workerId} onValueChange={setWorkerId} items={[{ value: ANY_WORKER, label: <>Bilo tko slobodan</> }, ...workers.map((worker) => ({ value: String(worker.id), label: <>{worker.name}</> }))]}>
              <SelectTrigger id="waitlist-worker">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY_WORKER}>Bilo tko slobodan</SelectItem>
                {workers.map((worker) => (
                  <SelectItem key={worker.id} value={String(worker.id)}>
                    {worker.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-earliest">Od datuma</Label>
              <Input
                id="waitlist-earliest"
                type="date"
                min={today()}
                value={earliestDate}
                onChange={(event) => {
                  setEarliestDate(event.target.value);
                  if (event.target.value > latestDate) {
                    setLatestDate(event.target.value);
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-latest">Do datuma</Label>
              <Input
                id="waitlist-latest"
                type="date"
                min={earliestDate}
                value={latestDate}
                onChange={(event) => setLatestDate(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-from-time">Najranije vrijeme</Label>
              <Input
                id="waitlist-from-time"
                type="time"
                value={earliestTime}
                onChange={(event) => setEarliestTime(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-to-time">Najkasnije vrijeme</Label>
              <Input
                id="waitlist-to-time"
                type="time"
                value={latestTime}
                onChange={(event) => setLatestTime(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Samo određenim danima (nije obavezno)</Label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((day) => {
                const active = daysOfWeek.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setDaysOfWeek((current) =>
                        current.includes(day.value)
                          ? current.filter((value) => value !== day.value)
                          : [...current, day.value],
                      )
                    }
                    className={`h-9 min-w-[50px] rounded-lg border px-2 text-sm transition ${
                      active
                        ? "border-primary bg-primary/10 font-medium"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-client-name">Ime i prezime</Label>
              <Input
                id="waitlist-client-name"
                value={name}
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waitlist-client-phone">Telefon</Label>
              <Input
                id="waitlist-client-phone"
                value={phone}
                maxLength={30}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="waitlist-client-email">E-mail</Label>
              <Input
                id="waitlist-client-email"
                type="email"
                value={email}
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Bez e-maila klijenta možete samo nazvati — automatska ponuda se
                šalje e-mailom.
              </p>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="waitlist-client-note">Napomena</Label>
              <Textarea
                id="waitlist-client-note"
                value={note}
                maxLength={200}
                rows={2}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={saving}
          >
            Odustani
          </Button>
          <Button disabled={!canSave || saving} onClick={() => void submit()}>
            {saving && <LoaderCircle className="animate-spin" />}
            Dodaj na listu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
