"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { BellRing, Check, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import type { PublicBookingCatalogDto } from "~/lib/public-booking/contracts";
import { ANY_WORKER_VALUE } from "~/lib/public-booking/contracts";

/**
 * "Nothing suits me — tell me when something frees up."
 *
 * The client describes a *window*, not a time, which is the only reason the
 * list can be filled automatically later: the salon does not have to guess
 * whether Thursday at 16:00 is any use to them.
 */

const TIME_PRESETS = [
  { id: "ANY", label: "Bilo kada", earliest: null, latest: null },
  { id: "MORNING", label: "Prijepodne", earliest: null, latest: "12:00" },
  { id: "AFTERNOON", label: "Poslijepodne", earliest: "12:00", latest: "17:00" },
  { id: "EVENING", label: "Navečer", earliest: "17:00", latest: null },
  { id: "CUSTOM", label: "Točno vrijeme", earliest: "09:00", latest: "12:00" },
] as const;

type PresetId = (typeof TIME_PRESETS)[number]["id"];

/** Monday first, the way a Croatian week is read. */
const WEEKDAYS = [
  { value: 1, label: "Pon" },
  { value: 2, label: "Uto" },
  { value: 3, label: "Sri" },
  { value: 4, label: "Čet" },
  { value: 5, label: "Pet" },
  { value: 6, label: "Sub" },
  { value: 0, label: "Ned" },
];

function isoDate(value: Date) {
  return format(value, "yyyy-MM-dd");
}

function shiftDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function WaitlistPanel({
  catalog,
  serviceIds,
  serviceNames,
  workerId,
  workerName,
  selectedDate,
  defaults,
  onClose,
}: {
  catalog: PublicBookingCatalogDto;
  serviceIds: number[];
  serviceNames: string[];
  /** The form's raw value: a worker id, or `any`. */
  workerId: string;
  workerName: string | null;
  selectedDate?: Date;
  defaults: { name: string; phone: string; email: string };
  onClose: () => void;
}) {
  const today = isoDate(new Date());
  const startDefault = useMemo(() => {
    const chosen = selectedDate ? isoDate(selectedDate) : today;
    return chosen < today ? today : chosen;
  }, [selectedDate, today]);
  const { maxHorizonDays, maxWindowDays, exclusiveHold } =
    catalog.business.waitlist;
  // Same rule as the booking flow: a demo salon renders everything so the owner
  // can see it, and only the submission is withheld.
  const isDemo = catalog.business.demoMode;
  const horizonEnd = shiftDays(today, maxHorizonDays);

  const [earliestDate, setEarliestDate] = useState(startDefault);
  const [latestDate, setLatestDate] = useState(() =>
    Math.min(6, maxWindowDays) >= 0
      ? shiftDays(startDefault, 6) > horizonEnd
        ? horizonEnd
        : shiftDays(startDefault, 6)
      : startDefault,
  );
  const [preset, setPreset] = useState<PresetId>("ANY");
  const [customEarliest, setCustomEarliest] = useState("09:00");
  const [customLatest, setCustomLatest] = useState("12:00");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [name, setName] = useState(defaults.name);
  const [phone, setPhone] = useState(defaults.phone);
  const [email, setEmail] = useState(defaults.email);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"NEW" | "EXISTING" | null>(null);

  const windowDays =
    Math.round(
      (new Date(`${latestDate}T00:00:00.000Z`).getTime() -
        new Date(`${earliestDate}T00:00:00.000Z`).getTime()) /
        86_400_000,
    ) + 1;
  const windowTooWide = windowDays > maxWindowDays;
  const windowInverted = latestDate < earliestDate;

  const toggleDay = (day: number) =>
    setDaysOfWeek((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day],
    );

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    const active = TIME_PRESETS.find((entry) => entry.id === preset)!;
    try {
      const response = await fetch(
        `/api/v1/public/businesses/${encodeURIComponent(catalog.business.slug)}/waitlist?locationSlug=${encodeURIComponent(
          catalog.business.location.slug,
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceIds,
            workerId:
              workerId && workerId !== ANY_WORKER_VALUE
                ? Number(workerId)
                : null,
            earliestDate,
            latestDate,
            daysOfWeek,
            earliestTime:
              preset === "CUSTOM" ? customEarliest : active.earliest,
            latestTime: preset === "CUSTOM" ? customLatest : active.latest,
            name,
            phone,
            email,
            note,
          }),
        },
      );
      const body = (await response.json()) as {
        alreadyOnList?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(body.error ?? "Prijavu nije moguće spremiti.");
      }
      setDone(body.alreadyOnList ? "EXISTING" : "NEW");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Prijavu nije moguće spremiti.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
            <Check className="size-4" />
          </span>
          <div>
            <h2 className="text-xl font-medium tracking-tight">
              {done === "EXISTING"
                ? "Već ste na listi čekanja"
                : "Na listi ste čekanja"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Javit ćemo vam se e-mailom na <strong>{email}</strong> čim se
              oslobodi termin koji odgovara vašem zahtjevu. Poruka sadrži
              poveznicu kojom termin potvrdite u jednom kliku.
            </p>
            {exclusiveHold && (
              <p className="mt-2 text-sm text-muted-foreground">
                Termin čuvamo samo za vas dok ne odgovorite, pa provjeravajte
                e-mail.
              </p>
            )}
          </div>
        </div>
        <Button variant="outline" className="mt-5" onClick={onClose}>
          Natrag na termine
        </Button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
          <BellRing className="size-4" />
        </span>
        <div>
          <h2 className="text-xl font-medium tracking-tight">
            Javite mi kad se oslobodi termin
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {serviceNames.join(" + ")} ·{" "}
            {workerName ?? "bilo tko slobodan"}. Recite nam kada vam odgovara i
            javljamo se čim se otvori mjesto.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="waitlist-from">Od datuma</Label>
            <Input
              id="waitlist-from"
              type="date"
              min={today}
              max={horizonEnd}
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
            <Label htmlFor="waitlist-to">Do datuma</Label>
            <Input
              id="waitlist-to"
              type="date"
              min={earliestDate}
              max={horizonEnd}
              value={latestDate}
              onChange={(event) => setLatestDate(event.target.value)}
            />
          </div>
        </div>
        {windowTooWide && (
          <p className="text-sm text-amber-700">
            Razdoblje može trajati najviše {maxWindowDays} dana. Skratite ga i
            pokušajte ponovno.
          </p>
        )}

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Termin počinje
          </p>
          <div className="flex flex-wrap gap-2">
            {TIME_PRESETS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={preset === entry.id}
                onClick={() => setPreset(entry.id)}
                className={`h-10 rounded-xl px-4 text-sm transition ${
                  preset === entry.id
                    ? "bg-primary font-medium text-primary-foreground shadow-sm"
                    : "bg-muted/60 text-foreground hover:bg-primary/10"
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>
          {preset === "CUSTOM" && (
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="waitlist-time-from">Najranije</Label>
                <Input
                  id="waitlist-time-from"
                  type="time"
                  value={customEarliest}
                  onChange={(event) => setCustomEarliest(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="waitlist-time-to">Najkasnije</Label>
                <Input
                  id="waitlist-time-to"
                  type="time"
                  value={customLatest}
                  onChange={(event) => setCustomLatest(event.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Samo određenim danima
            <span className="ml-2 normal-case tracking-normal opacity-70">
              (nije obavezno)
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const active = daysOfWeek.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day.value)}
                  className={`h-10 min-w-[54px] rounded-xl px-3 text-sm transition ${
                    active
                      ? "bg-primary font-medium text-primary-foreground shadow-sm"
                      : "bg-muted/60 text-foreground hover:bg-primary/10"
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
            <Label htmlFor="waitlist-name">Ime i prezime</Label>
            <Input
              id="waitlist-name"
              value={name}
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="waitlist-phone">Telefon</Label>
            <Input
              id="waitlist-phone"
              value={phone}
              maxLength={30}
              inputMode="tel"
              onChange={(event) => setPhone(event.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="waitlist-email">E-mail</Label>
            <Input
              id="waitlist-email"
              type="email"
              value={email}
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Obavijest o oslobođenom terminu šaljemo e-mailom, pa nam je ova
              adresa nužna.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="waitlist-note">Napomena (nije obavezno)</Label>
            <Textarea
              id="waitlist-note"
              value={note}
              maxLength={200}
              rows={2}
              placeholder="npr. Mogu doći i u zadnji tren."
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {isDemo && (
          <p className="text-sm opacity-70">
            Ovo je demo prikaz. Lista čekanja još nije aktivna, pa se prijava ne
            može spremiti.
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Odustani
          </Button>
          <Button
            type="button"
            disabled={
              submitting ||
              isDemo ||
              windowTooWide ||
              windowInverted ||
              name.trim().length === 0 ||
              phone.trim().length < 5 ||
              !email.includes("@")
            }
            onClick={() => void submit()}
          >
            {submitting && <LoaderCircle className="animate-spin" />}
            Prijavi me na listu čekanja
          </Button>
        </div>
      </div>
    </section>
  );
}
