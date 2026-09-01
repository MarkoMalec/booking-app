"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowUp,
  BellRing,
  CalendarClock,
  Clock3,
  Hourglass,
  Search,
  Settings2,
  Trash2,
  TrendingUp,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import {
  WAITLIST_ENTRY_STATUS_LABELS,
  WAITLIST_MODE_LABELS,
  responseWindowLabel,
  type WaitlistSettings,
} from "~/lib/waitlist/settings";
import { WaitlistEntryDialog } from "./WaitlistEntryDialog";
import { WaitlistSlotDialog } from "./WaitlistSlotDialog";
import {
  formatCalendarDate,
  waitingLabel,
  WEEKDAY_NAMES,
  windowTimeLabel,
  type WaitlistRow,
  type WaitlistServiceOption,
  type WaitlistWorkerOption,
} from "./types";

/**
 * The waiting list as staff work it.
 *
 * Rows are in queue order — priority first, then longest waiting — which is
 * exactly the order the engine offers freed slots in. What is at the top is
 * genuinely next, so "Ponudi termin" never contradicts what the system would
 * have done on its own.
 */

const VIEWS = [
  { id: "OPEN", label: "Aktivni" },
  { id: "OFFERED", label: "Čeka odgovor" },
  { id: "CLOSED", label: "Riješeni" },
  { id: "ALL", label: "Sve" },
] as const;

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-primary/10 text-primary",
  OFFERED: "bg-amber-100 text-amber-800",
  BOOKED: "bg-emerald-100 text-emerald-800",
  EXPIRED: "bg-muted text-muted-foreground",
  CANCELLED: "bg-muted text-muted-foreground",
};

export function WaitlistManager({
  locationName,
  timezone,
  settings,
  settingsHref,
  canManage,
  view,
  search,
  stats,
  entries,
  services,
  workers,
}: {
  locationName: string;
  timezone: string;
  settings: WaitlistSettings;
  settingsHref: string;
  canManage: boolean;
  view: string;
  search: string;
  stats: { open: number; offered: number; filled: number; closed: number };
  entries: WaitlistRow[];
  services: WaitlistServiceOption[];
  workers: WaitlistWorkerOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(search);
  const [slotEntry, setSlotEntry] = useState<WaitlistRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const navigate = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const mutate = async (
    entry: WaitlistRow,
    action: () => Promise<Response>,
    success: string,
  ) => {
    setBusyId(entry.id);
    try {
      const response = await action();
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Radnju nije moguće dovršiti.");
      }
      toast.success(success);
      router.refresh();
    } catch (failure) {
      toast.error(
        failure instanceof Error
          ? failure.message
          : "Radnju nije moguće dovršiti.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const bump = (entry: WaitlistRow) =>
    mutate(
      entry,
      () =>
        fetch(`/api/admin/waitlist/${encodeURIComponent(entry.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priority: entry.priority > 0 ? 0 : 10 }),
        }),
      entry.priority > 0
        ? "Prioritet je uklonjen."
        : "Klijent je pomaknut na vrh liste.",
    );

  const remove = (entry: WaitlistRow) => {
    if (
      !window.confirm(
        `Ukloniti ${entry.name} s liste čekanja? Klijent dobiva obavijest da prijava više nije aktivna.`,
      )
    ) {
      return;
    }
    void mutate(
      entry,
      () =>
        fetch(`/api/admin/waitlist/${encodeURIComponent(entry.id)}`, {
          method: "DELETE",
        }),
      "Prijava je uklonjena s liste.",
    );
  };

  const conversion =
    stats.closed > 0 ? Math.round((stats.filled / stats.closed) * 100) : null;
  const mode = WAITLIST_MODE_LABELS[settings.waitlistMode];

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary">{locationName}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Lista čekanja
          </h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Klijenti koji čekaju da se termin oslobodi. Kad netko otkaže, sustav
            sam provjeri kome taj termin stvarno odgovara i javi im se.
          </p>
        </div>
        {canManage && (
          <WaitlistEntryDialog services={services} workers={workers} />
        )}
      </div>

      {!settings.waitlistEnabled ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                Lista čekanja nije uključena za ovu lokaciju
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Klijenti se još ne mogu prijaviti kroz online formu. Prijave
                unesene ovdje i dalje možete voditi ručno.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href={settingsHref}>
                <Settings2 />
                Uključi u postavkama
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
                <BellRing className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium">
                  Obavještavanje: {mode.name}
                  {settings.waitlistMode !== "MANUAL" &&
                    ` · rok za odgovor ${responseWindowLabel(settings.waitlistResponseMinutes)}`}
                  {settings.waitlistMode === "ALL_AT_ONCE" &&
                    ` · do ${settings.waitlistMaxOffersPerSlot} klijenata po terminu`}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {mode.description}
                </p>
              </div>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={settingsHref}>Promijeni</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={<Hourglass className="size-4" />}
          label="Na čekanju"
          value={String(stats.open)}
          hint="Aktivne prijave koje čekaju termin"
        />
        <StatTile
          icon={<Clock3 className="size-4" />}
          label="Čeka odgovor"
          value={String(stats.offered)}
          hint="Klijenti kojima je termin ponuđen"
        />
        <StatTile
          icon={<CalendarClock className="size-4" />}
          label="Popunjeno (30 dana)"
          value={String(stats.filled)}
          hint="Termina spašenih s liste čekanja"
        />
        <StatTile
          icon={<TrendingUp className="size-4" />}
          label="Uspješnost"
          value={conversion === null ? "—" : `${conversion}%`}
          hint={
            conversion === null
              ? "Još nema zatvorenih prijava"
              : `${stats.filled} od ${stats.closed} zatvorenih prijava`
          }
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {VIEWS.map((entry) => (
            <Button
              key={entry.id}
              size="sm"
              variant={view === entry.id ? "default" : "outline"}
              disabled={pending}
              onClick={() => navigate({ view: entry.id })}
            >
              {entry.label}
            </Button>
          ))}
        </div>
        <form
          className="relative sm:w-72"
          onSubmit={(event) => {
            event.preventDefault();
            navigate({ search: query });
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Traži po imenu, telefonu ili e-mailu"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>
      </div>

      {entries.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center">
            <Hourglass className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 font-medium">Nema prijava u ovom prikazu</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Prijave s online forme i one koje unesete ručno pojavit će se
              ovdje.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, index) => (
            <WaitlistCard
              key={entry.id}
              entry={entry}
              position={index + 1}
              timezone={timezone}
              canManage={canManage}
              busy={busyId === entry.id}
              onOffer={() => setSlotEntry(entry)}
              onBump={() => void bump(entry)}
              onRemove={() => remove(entry)}
            />
          ))}
        </div>
      )}

      <WaitlistSlotDialog
        entry={slotEntry}
        timezone={timezone}
        onClose={() => setSlotEntry(null)}
      />
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="py-5">
        <div className="flex items-center gap-2 text-muted-foreground">
          {icon}
          <span className="text-xs font-medium uppercase tracking-[0.12em]">
            {label}
          </span>
        </div>
        <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function WaitlistCard({
  entry,
  position,
  timezone,
  canManage,
  busy,
  onOffer,
  onBump,
  onRemove,
}: {
  entry: WaitlistRow;
  position: number;
  timezone: string;
  canManage: boolean;
  busy: boolean;
  onOffer: () => void;
  onBump: () => void;
  onRemove: () => void;
}) {
  const open = entry.status === "ACTIVE" || entry.status === "OFFERED";
  const sameDay = entry.earliestDate === entry.latestDate;
  const offerFormatter = new Intl.DateTimeFormat("hr-HR", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });

  return (
    <Card className={busy ? "opacity-60" : undefined}>
      <CardContent className="flex flex-col gap-4 py-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-4">
          <div className="hidden w-8 shrink-0 pt-1 text-center text-sm font-medium text-muted-foreground sm:block">
            {open ? position : "—"}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{entry.name}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  STATUS_STYLES[entry.status] ?? "bg-muted"
                }`}
              >
                {WAITLIST_ENTRY_STATUS_LABELS[entry.status]}
              </span>
              {entry.priority > 0 && open && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  Prioritet
                </span>
              )}
              {entry.source === "STAFF" && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  Uneseno u salonu
                </span>
              )}
            </div>

            <p className="text-sm">
              {entry.serviceNames.join(" + ")}
              <span className="text-muted-foreground">
                {" · "}
                {entry.workerName ?? "bilo tko slobodan"}
              </span>
            </p>

            <p className="text-sm text-muted-foreground">
              {sameDay
                ? formatCalendarDate(entry.earliestDate)
                : `${formatCalendarDate(entry.earliestDate)} – ${formatCalendarDate(entry.latestDate)}`}
              {" · "}
              {windowTimeLabel(entry.earliestTime, entry.latestTime)}
              {entry.daysOfWeek.length > 0 &&
                ` · ${entry.daysOfWeek
                  .map((day) => WEEKDAY_NAMES[day])
                  .filter(Boolean)
                  .join(", ")}`}
            </p>

            <p className="text-xs text-muted-foreground">
              Čeka {waitingLabel(entry.createdAt)}
              {entry.notifiedCount > 0 &&
                ` · obaviješten ${entry.notifiedCount}×`}
              {entry.phone && ` · ${entry.phone}`}
              {entry.email ? ` · ${entry.email}` : " · bez e-maila"}
            </p>

            {entry.note && (
              <p className="text-sm italic text-muted-foreground">
                „{entry.note}“
              </p>
            )}

            {entry.pendingOffer && (
              <p className="text-sm text-amber-700">
                Ponuđen termin{" "}
                {offerFormatter.format(new Date(entry.pendingOffer.startTime))}{" "}
                · odgovor do{" "}
                {offerFormatter.format(new Date(entry.pendingOffer.expiresAt))}
                {entry.pendingOffer.holdsSlot &&
                  " · termin je rezerviran za njega"}
              </p>
            )}

            {!open && entry.closedReason && (
              <p className="text-xs text-muted-foreground">
                {entry.closedReason}
              </p>
            )}
          </div>
        </div>

        {canManage && open && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={onOffer}>
              <CalendarClock />
              Ponudi termin
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={onBump}
              title={
                entry.priority > 0
                  ? "Vrati u redoslijed po vremenu čekanja"
                  : "Ovaj klijent dobiva sljedeći slobodan termin"
              }
            >
              <ArrowUp />
              {entry.priority > 0 ? "Makni prioritet" : "Prioritet"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={onRemove}
              aria-label={`Ukloni ${entry.name} s liste čekanja`}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
