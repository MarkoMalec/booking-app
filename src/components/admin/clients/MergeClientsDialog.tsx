"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  LoaderCircle,
  Merge,
  StickyNote,
} from "lucide-react";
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
} from "~/components/ui/dialog";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import {
  contactChoices,
  mergedNotesText,
  orderedForMerge,
  suggestedContact,
  type ContactChoice,
} from "~/lib/clients/merge";
import { moneyLabel, plural } from "~/lib/dashboard/labels";
import { cn } from "~/lib/utils";

type MergeCandidate = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: Date;
  appointmentCount: number;
  upcomingAppointments: number;
  completedAppointments: number;
  bookings: number;
  openWaitlistEntries: number;
  totalSpent: number;
  lastVisit: Date | null;
};

type PreviewResponse = {
  currency: string;
  suggestedSurvivorId: string;
  clients: (Omit<MergeCandidate, "createdAt" | "lastVisit"> & {
    createdAt: string;
    lastVisit: string | null;
  })[];
  error?: string;
};

type ContactField = "name" | "phone" | "email";

const dateFormatter = new Intl.DateTimeFormat("hr-HR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function shortDate(value: Date) {
  return dateFormatter.format(value);
}

export function MergeClientsDialog({
  clientIds,
  open,
  onOpenChange,
  onMerged,
}: {
  clientIds: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMerged: () => void;
}) {
  const router = useRouter();
  const [candidates, setCandidates] = useState<MergeCandidate[] | null>(null);
  const [currency, setCurrency] = useState("EUR");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [survivorId, setSurvivorId] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [moveHistory, setMoveHistory] = useState(true);
  const [keepNotes, setKeepNotes] = useState(true);
  const [notes, setNotes] = useState("");
  const [merging, setMerging] = useState(false);

  const key = clientIds.join(",");
  useEffect(() => {
    if (!open) return;
    let active = true;
    setCandidates(null);
    setLoadError(null);
    // Re-opening the dialog is a fresh decision, not a continuation of the one
    // that was cancelled.
    setMoveHistory(true);
    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/clients/merge?ids=${encodeURIComponent(key)}`,
        );
        const body = (await response.json()) as PreviewResponse;
        if (!active) return;
        if (!response.ok) {
          throw new Error(body.error ?? "Učitavanje nije uspjelo.");
        }
        setCurrency(body.currency);
        setCandidates(
          body.clients.map((client) => ({
            ...client,
            createdAt: new Date(client.createdAt),
            lastVisit: client.lastVisit ? new Date(client.lastVisit) : null,
          })),
        );
        setSurvivorId(body.suggestedSurvivorId);
      } catch (error) {
        if (!active) return;
        setLoadError(
          error instanceof Error ? error.message : "Učitavanje nije uspjelo.",
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [key, open]);

  const ordered = useMemo(
    () => (candidates ? orderedForMerge(candidates, survivorId) : []),
    [candidates, survivorId],
  );
  const survivor = ordered[0];
  const losers = ordered.slice(1);
  const choices = useMemo(
    () => (candidates ? contactChoices(candidates, survivorId) : null),
    [candidates, survivorId],
  );

  // Every default follows from the survivor, so re-deriving them all when it
  // changes is the only way the dialog can keep promising what it will write.
  useEffect(() => {
    if (!candidates || !survivorId) return;
    const [keeping, ...dropping] = orderedForMerge(candidates, survivorId);
    if (!keeping) return;
    setContact(suggestedContact(candidates, survivorId));
    setNotes(mergedNotesText(keeping, dropping) ?? "");
    setKeepNotes(true);
  }, [candidates, survivorId]);

  const moving = useMemo(
    () =>
      losers.reduce(
        (total, client) => ({
          appointments: total.appointments + client.appointmentCount,
          bookings: total.bookings + client.bookings,
          waitlist: total.waitlist + client.openWaitlistEntries,
          spent: total.spent + client.totalSpent,
        }),
        { appointments: 0, bookings: 0, waitlist: 0, spent: 0 },
      ),
    [losers],
  );
  const hasNotesToMerge = losers.some((client) => client.notes?.trim());
  const ownNotes = survivor?.notes?.trim() ?? "";
  // Same rule the client form enforces: without one of these, nothing can ever
  // match this person to a booking again.
  const hasIdentifier = Boolean(contact.phone || contact.email);

  const setField = useCallback(
    (field: ContactField, value: string) =>
      setContact((current) => ({ ...current, [field]: value })),
    [],
  );

  const merge = async () => {
    if (!survivor) return;
    setMerging(true);
    try {
      const response = await fetch("/api/admin/clients/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          survivorId: survivor.id,
          clientIds: ordered.map((client) => client.id),
          moveHistory,
          name: contact.name,
          phone: contact.phone,
          email: contact.email,
          notes: keepNotes ? notes : ownNotes,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Spajanje nije uspjelo.");
      toast.success(
        `${ordered.length} profila spojeno u „${contact.name}”.`,
      );
      onOpenChange(false);
      onMerged();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spajanje nije uspjelo.",
      );
    } finally {
      setMerging(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Merge className="size-5" />
          </div>
          <DialogTitle>Spoji klijente</DialogTitle>
          <DialogDescription>
            {clientIds.length} profila postat će jedan. Odaberite koji ostaje —
            ostali se arhiviraju, a njihova povijest se ne gubi.
          </DialogDescription>
        </DialogHeader>

        {loadError ? (
          <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            {loadError}
          </p>
        ) : !candidates || !survivor || !choices ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" />
            Učitavanje profila…
          </div>
        ) : (
          <div className="space-y-6 py-1">
            <section className="space-y-2">
              <Label className="text-sm font-semibold">
                Koji profil ostaje?
              </Label>
              <RadioGroup
                value={survivorId}
                onValueChange={setSurvivorId}
                className="gap-2"
              >
                {ordered.map((client) => (
                  <SurvivorOption
                    key={client.id}
                    client={client}
                    currency={currency}
                    selected={client.id === survivorId}
                    onSelect={() => setSurvivorId(client.id)}
                  />
                ))}
              </RadioGroup>
            </section>

            <section className="space-y-3">
              <div>
                <Label className="text-sm font-semibold">
                  Podaci spojenog profila
                </Label>
                <p className="text-sm text-muted-foreground">
                  Prazna polja popunjavamo podacima s dupliciranih profila.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ContactPicker
                  label="Ime i prezime"
                  className="sm:col-span-2"
                  choices={choices.name}
                  value={contact.name}
                  survivorId={survivorId}
                  onChange={(value) => setField("name", value)}
                />
                <ContactPicker
                  label="Telefon"
                  choices={choices.phone}
                  value={contact.phone}
                  survivorId={survivorId}
                  onChange={(value) => setField("phone", value)}
                />
                <ContactPicker
                  label="E-mail"
                  choices={choices.email}
                  value={contact.email}
                  survivorId={survivorId}
                  onChange={(value) => setField("email", value)}
                />
              </div>
            </section>

            <section className="space-y-3">
              <ToggleRow
                checked={moveHistory}
                onCheckedChange={setMoveHistory}
                title="Prebaci svu povijest na odabrani profil"
                description={
                  moving.appointments + moving.bookings + moving.waitlist === 0
                    ? "Duplicirani profili nemaju povijest za prebacivanje."
                    : [
                        `${moving.appointments} ${plural(moving.appointments, "termin", "termina", "termina")}`,
                        `${moving.bookings} ${plural(moving.bookings, "rezervacija", "rezervacije", "rezervacija")}`,
                        `${moving.waitlist} ${plural(moving.waitlist, "prijava", "prijave", "prijava")} na listi čekanja`,
                        `${moneyLabel(moving.spent, currency)} prometa`,
                      ].join(" · ")
                }
              />
              {!moveHistory &&
                moving.appointments + moving.bookings + moving.waitlist > 0 && (
                  <p className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>
                      Povijest ostaje na arhiviranim profilima i neće se vidjeti
                      kod {contact.name || "odabranog klijenta"}. Otvorene
                      prijave na listu čekanja bit će otkazane.
                    </span>
                  </p>
                )}
              {hasNotesToMerge && (
                <ToggleRow
                  checked={keepNotes}
                  onCheckedChange={setKeepNotes}
                  title="Spoji interne bilješke"
                  description="Bilješke s dupliciranih profila dodaju se ispod postojećih."
                />
              )}
              {hasNotesToMerge && keepNotes && (
                <div>
                  <Label className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <StickyNote className="size-3.5" />
                    Bilješke spojenog profila
                  </Label>
                  <Textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={5}
                    className="text-sm"
                  />
                </div>
              )}
            </section>

            <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
              <ArrowRight className="mt-0.5 size-4 shrink-0" />
              <span>
                {losers.length}{" "}
                {plural(losers.length, "profil", "profila", "profila")} se
                arhivira i preusmjerava na „{contact.name || survivor.name}”.
                Budući termini i podsjetnici preuzimaju odabrane kontakt
                podatke; već odrađeni termini ostaju kakvi su bili.
              </span>
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={merging}
          >
            Odustani
          </Button>
          <Button
            onClick={merge}
            disabled={merging || !survivor || !contact.name || !hasIdentifier}
            title={
              survivor && !hasIdentifier
                ? "Spojeni profil treba telefon ili e-mail."
                : undefined
            }
          >
            {merging ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Merge />
            )}
            Spoji {ordered.length || clientIds.length} profila
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SurvivorOption({
  client,
  currency,
  selected,
  onSelect,
}: {
  client: MergeCandidate;
  currency: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <div
      onClick={onSelect}
      className={cn(
        "flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors",
        selected ? "border-primary bg-primary/5" : "hover:bg-muted/50",
      )}
    >
      <RadioGroupItem value={client.id} className="mt-1 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{client.name}</p>
        <p className="truncate text-sm text-muted-foreground">
          {[client.phone, client.email].filter(Boolean).join(" · ") ||
            "Bez kontakt podataka"}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            {client.appointmentCount}{" "}
            {plural(client.appointmentCount, "termin", "termina", "termina")}
          </span>
          <span>{moneyLabel(client.totalSpent, currency)}</span>
          <span>
            {client.lastVisit
              ? `zadnji posjet ${shortDate(client.lastVisit)}`
              : "bez posjeta"}
          </span>
          <span>klijent od {shortDate(client.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

function ContactPicker({
  label,
  choices,
  value,
  survivorId,
  onChange,
  className,
}: {
  label: string;
  choices: ContactChoice[];
  value: string;
  survivorId: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label className="mb-2 block text-xs text-muted-foreground">
        {label}
      </Label>
      {choices.length > 1 ? (
        <Select value={value} onValueChange={onChange} items={[...choices.map((choice) => ({ value: choice.value, label: <>{choice.value}
                                  {choice.clientIds.includes(survivorId) && (
                                    <span className="ml-2 text-xs text-muted-foreground">
                                      trenutni
                                    </span>
                                  )}</> }))]}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {choices.map((choice) => (
              <SelectItem key={choice.value} value={choice.value}>
                {choice.value}
                {choice.clientIds.includes(survivorId) && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    trenutni
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p
          className={cn(
            "flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm",
            !choices.length && "text-muted-foreground",
          )}
        >
          {choices[0]?.value ?? "Nije uneseno"}
        </p>
      )}
    </div>
  );
}

function ToggleRow({
  checked,
  onCheckedChange,
  title,
  description,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="mt-0.5 shrink-0"
      />
    </div>
  );
}
