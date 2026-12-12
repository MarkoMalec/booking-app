"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import toast from "react-hot-toast";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { SearchField } from "~/components/admin/page/SearchField";
import { Badge, type BadgeProps } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import {
  WAITLIST_ENTRY_STATUS_LABELS,
  WAITLIST_MODE_LABELS,
  responseWindowLabel,
  type WaitlistSettings,
} from "~/lib/waitlist/settings";
import type { FreedSlotSuggestion } from "~/lib/waitlist/freed";
import { FreedSlotCard } from "./FreedSlotCard";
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
 * Rows are in queue order (priority first, then longest waiting), which is
 * exactly the order the engine offers freed slots in, so "Ponudi termin" never
 * contradicts what the system would have done on its own. Clients who already
 * have an offer wait for their answer in their own card below the queue.
 */

const STATUS_TONE: Record<WaitlistRow["status"], BadgeProps["variant"]> = {
  ACTIVE: "neutral",
  OFFERED: "warn",
  BOOKED: "ok",
  EXPIRED: "neutral",
  CANCELLED: "neutral",
};

export function WaitlistManager({
  timezone,
  settings,
  settingsHref,
  canManage,
  view,
  search,
  stats,
  freedSlot,
  entries,
  services,
  workers,
}: {
  timezone: string;
  settings: WaitlistSettings;
  settingsHref: string;
  canManage: boolean;
  view: string;
  search: string;
  stats: { open: number; offered: number };
  freedSlot: FreedSlotSuggestion | null;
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
  const [removing, setRemoving] = useState<WaitlistRow | null>(null);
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

  const remove = (entry: WaitlistRow) =>
    mutate(
      entry,
      () =>
        fetch(`/api/admin/waitlist/${encodeURIComponent(entry.id)}`, {
          method: "DELETE",
        }),
      "Prijava je uklonjena s liste.",
    );

  const mode = WAITLIST_MODE_LABELS[settings.waitlistMode];
  // In the queue view the offered clients get their own card below.
  const queue =
    view === "OPEN"
      ? entries.filter((entry) => entry.status === "ACTIVE")
      : entries;
  const awaiting =
    view === "OPEN" ? entries.filter((entry) => entry.pendingOffer) : [];
  const offerFormatter = new Intl.DateTimeFormat("hr-HR", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
  const timeFormatter = new Intl.DateTimeFormat("hr-HR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });

  const rowMenu = (entry: WaitlistRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="size-8"
          disabled={busyId === entry.id}
          aria-label={`Više akcija za ${entry.name}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void bump(entry)}>
          {entry.priority > 0 ? "Makni prioritet" : "Daj prioritet"}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={() => setRemoving(entry)}
        >
          Ukloni s liste
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <PageHeader
        destination="waitlist"
        description="Klijenti koji čekaju slobodan termin. Kad netko otkaže, ponudite termin onome kome odgovara."
        actions={
          canManage && (
            <WaitlistEntryDialog services={services} workers={workers} />
          )
        }
      />

      {settings.waitlistEnabled ? (
        <p className="text-sm text-muted-foreground">
          Obavještavanje:{" "}
          <span className="font-medium text-foreground">{mode.name}</span>
          {settings.waitlistMode !== "MANUAL" &&
            ` · rok za odgovor ${responseWindowLabel(settings.waitlistResponseMinutes)}`}
          {settings.waitlistMode === "ALL_AT_ONCE" &&
            ` · do ${settings.waitlistMaxOffersPerSlot} klijenata po terminu`}
          {" · "}
          <Link href={settingsHref} className="underline underline-offset-2">
            Promijeni
          </Link>
        </p>
      ) : (
        <Card className="flex flex-col gap-3 border-dashed px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">
              Lista čekanja nije uključena za ovu lokaciju
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Klijenti se ne mogu prijaviti kroz online formu. Prijave unesene
              ovdje možete voditi ručno.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href={settingsHref}>Uključi u postavkama</Link>
          </Button>
        </Card>
      )}

      {freedSlot && <FreedSlotCard freed={freedSlot} timezone={timezone} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          value={view}
          disabled={pending}
          onValueChange={(next) => next && navigate({ view: next })}
          aria-label="Prikaz"
        >
          <ToggleGroupItem value="OPEN">Čekaju {stats.open}</ToggleGroupItem>
          <ToggleGroupItem value="OFFERED">
            Ponuđeno {stats.offered}
          </ToggleGroupItem>
          <ToggleGroupItem value="CLOSED">Zatvoreno</ToggleGroupItem>
        </ToggleGroup>
        <form
          className="w-full sm:w-72"
          onSubmit={(event) => {
            event.preventDefault();
            navigate({ search: query });
          }}
        >
          <SearchField
            label="Traži"
            placeholder="Traži ime ili telefon"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Klijent</TableHead>
              <TableHead>Želi</TableHead>
              <TableHead>Kada može</TableHead>
              <TableHead>Čeka</TableHead>
              <TableHead>
                <span className="sr-only">Akcije</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queue.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  Nema prijava u ovom prikazu.
                </TableCell>
              </TableRow>
            ) : (
              queue.map((entry, index) => {
                const open =
                  entry.status === "ACTIVE" || entry.status === "OFFERED";
                return (
                  <TableRow
                    key={entry.id}
                    className={busyId === entry.id ? "opacity-60" : undefined}
                  >
                    <TableCell className="text-muted-foreground">
                      {open ? (
                        <>
                          {entry.priority > 0 && (
                            <span title="Prioritet" className="mr-1">
                              ★
                            </span>
                          )}
                          {index + 1}
                        </>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="flex flex-wrap items-center gap-1.5 font-medium">
                        {entry.name}
                        {entry.status !== "ACTIVE" && (
                          <Badge
                            variant={STATUS_TONE[entry.status]}
                            title={entry.closedReason ?? undefined}
                          >
                            {WAITLIST_ENTRY_STATUS_LABELS[entry.status]}
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {entry.phone}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p>{entry.serviceNames.join(" + ")}</p>
                      <p className="text-xs text-muted-foreground">
                        {entry.workerName ?? "bilo tko"}
                      </p>
                      {entry.note && (
                        <p className="max-w-56 truncate text-xs italic text-muted-foreground">
                          „{entry.note}“
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <p>
                        {entry.earliestDate === entry.latestDate
                          ? formatCalendarDate(entry.earliestDate)
                          : `${formatCalendarDate(entry.earliestDate)}–${formatCalendarDate(entry.latestDate)}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          entry.daysOfWeek
                            .map((day) => WEEKDAY_NAMES[day])
                            .filter(Boolean)
                            .join(", "),
                          windowTimeLabel(entry.earliestTime, entry.latestTime),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {waitingLabel(entry.createdAt)}
                    </TableCell>
                    <TableCell>
                      {canManage && open && (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === entry.id}
                            onClick={() => setSlotEntry(entry)}
                          >
                            Ponudi termin
                          </Button>
                          {rowMenu(entry)}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {awaiting.length > 0 && (
        <Card className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Čeka odgovor
          </p>
          <ul className="mt-2 divide-y">
            {awaiting.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5"
              >
                <span className="font-medium">{entry.name}</span>
                <span className="flex-1 text-sm text-muted-foreground">
                  Ponuđeno:{" "}
                  {offerFormatter.format(
                    new Date(entry.pendingOffer!.startTime),
                  )}{" "}
                  · {entry.serviceNames.join(" + ")}
                  {entry.pendingOffer!.holdsSlot && " · termin je zadržan"}
                </span>
                <Badge variant="warn">
                  Odgovor do{" "}
                  {timeFormatter.format(
                    new Date(entry.pendingOffer!.expiresAt),
                  )}
                </Badge>
                {canManage && rowMenu(entry)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <WaitlistSlotDialog
        entry={slotEntry}
        timezone={timezone}
        onClose={() => setSlotEntry(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Ukloniti ${removing?.name ?? ""} s liste čekanja?`}
        description="Klijent dobiva obavijest da prijava više nije aktivna."
        confirmLabel="Ukloni s liste"
        destructive
        onConfirm={() => (removing ? remove(removing) : undefined)}
      />
    </>
  );
}
