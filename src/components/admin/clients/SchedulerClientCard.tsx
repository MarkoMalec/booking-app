"use client";

import { useEffect, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LoaderCircle,
  Mail,
  Phone,
  Search,
  StickyNote,
  Unlink,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "~/components/ui/collapsible";
import { Input } from "~/components/ui/input";
import { ScrollArea } from "~/components/ui/scroll-area";
import { useAdminPath } from "~/lib/admin/useAdminPath";
import { cn } from "~/lib/utils";

export interface SchedulerClientSelection {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

interface ClientSearchResult extends SchedulerClientSelection {
  appointmentCount: number;
}

interface ClientAppointmentSummary {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  serviceName: string;
  workerName: string;
  locationName: string;
}

interface SchedulerClientDetail extends SchedulerClientSelection {
  notes: string | null;
  createdAt: string;
  appointmentCount: number;
  completedCount: number;
  futureAppointments: ClientAppointmentSummary[];
  pastAppointments: ClientAppointmentSummary[];
}

interface ClientSearchResponse {
  clients: ClientSearchResult[];
  page: number;
  pageCount: number;
  total: number;
  error?: string;
}

interface ClientDetailResponse {
  client?: SchedulerClientDetail;
  error?: string;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Na čekanju",
  CONFIRMED: "Potvrđeno",
  CHECKED_IN: "Klijent stigao",
  IN_PROGRESS: "U tijeku",
  COMPLETED: "Završeno",
  CANCELLED_CLIENT: "Otkazao klijent",
  CANCELLED_SALON: "Otkazao salon",
  NO_SHOW: "Nije došao/la",
};

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as T | null;
  if (!response.ok) {
    const message = (body as { error?: string } | null)?.error;
    throw new Error(message ?? "Podatke o klijentu nije moguće učitati.");
  }
  if (!body) throw new Error("Poslužitelj nije vratio podatke o klijentu.");
  return body;
}

export function SchedulerClientCard({
  clientId,
  timeZone,
  disabled = false,
  onClientChange,
}: {
  clientId: string | null;
  timeZone: string;
  disabled?: boolean;
  onClientChange: (client: SchedulerClientSelection | null) => void;
}) {
  const adminPath = useAdminPath();
  const [detail, setDetail] = useState<SchedulerClientDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(Boolean(clientId));
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailReload, setDetailReload] = useState(0);
  const [choosing, setChoosing] = useState(!clientId);
  const [appointmentsOpen, setAppointmentsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [searchResults, setSearchResults] = useState<ClientSearchResult[]>([]);
  const [pageCount, setPageCount] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    setChoosing(!clientId);
    setAppointmentsOpen(false);
  }, [clientId]);

  useEffect(() => {
    if (!clientId) {
      setDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);
    void fetch(`/api/admin/clients/${encodeURIComponent(clientId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => readJson<ClientDetailResponse>(response))
      .then((response) => {
        if (!response.client) throw new Error("Klijent nije pronađen.");
        setDetail(response.client);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setDetail(null);
        setDetailError(
          error instanceof Error
            ? error.message
            : "Podatke o klijentu nije moguće učitati.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [clientId, detailReload]);

  useEffect(() => {
    if (!choosing) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page) });
      if (query.trim()) params.set("search", query.trim());
      setSearchLoading(true);
      setSearchError(null);
      void fetch(`/api/admin/clients?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((response) => readJson<ClientSearchResponse>(response))
        .then((response) => {
          setSearchResults(response.clients);
          setPageCount(response.pageCount);
          setTotal(response.total);
          if (response.page !== page) setPage(response.page);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setSearchResults([]);
          setSearchError(
            error instanceof Error
              ? error.message
              : "Pretraživanje klijenata nije uspjelo.",
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearchLoading(false);
        });
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [choosing, page, query]);

  const selectClient = (client: ClientSearchResult) => {
    onClientChange({
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
    });
    setChoosing(false);
  };

  if (choosing) {
    return (
      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <header className="flex items-center justify-between gap-3 border-b px-3.5 py-3">
          <div>
            <p className="text-sm font-semibold">
              {clientId ? "Promijeni klijenta" : "Dodijeli klijenta"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Pretražite ime, telefon ili e-mail.
            </p>
          </div>
          {clientId ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => setChoosing(false)}
            >
              Odustani
            </Button>
          ) : null}
        </header>
        <div className="p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              disabled={disabled}
              className="h-9 pl-9 pr-9"
              placeholder="Pretraži klijente…"
              aria-label="Pretraži klijente"
              onChange={(event) => {
                setQuery(event.currentTarget.value);
                setPage(1);
              }}
            />
            {searchLoading ? (
              <LoaderCircle className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            ) : null}
          </div>

          <div className="mt-3 min-h-40">
            {searchError ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-4 text-center text-xs text-destructive">
                {searchError}
              </div>
            ) : !searchLoading && searchResults.length === 0 ? (
              <div className="rounded-lg border border-dashed px-3 py-8 text-center">
                <UserRound className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 text-xs text-muted-foreground">
                  Nema klijenata za ovaj upit.
                </p>
              </div>
            ) : (
              <div className="divide-y overflow-hidden rounded-lg border">
                {searchResults.map((client) => (
                  <button
                    type="button"
                    key={client.id}
                    disabled={disabled}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => selectClient(client)}
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {client.name.slice(0, 1).toLocaleUpperCase("hr-HR")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-xs font-semibold">
                        {client.name}
                      </strong>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {client.phone ?? client.email ?? "Kontakt nije unesen"}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {client.appointmentCount} termina
                    </span>
                    {client.id === clientId ? (
                      <Check className="size-4 shrink-0 text-primary" />
                    ) : null}
                  </button>
                ))}
              </div>
            )}
          </div>

          <footer className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
            <span className="text-[11px] text-muted-foreground">
              {total === 0
                ? "Nema rezultata"
                : `${total} ${total === 1 ? "klijent" : "klijenata"}`}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Prethodna stranica klijenata"
                disabled={disabled || searchLoading || page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-14 text-center text-[11px] tabular-nums text-muted-foreground">
                {page} / {pageCount}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Sljedeća stranica klijenata"
                disabled={disabled || searchLoading || page >= pageCount}
                onClick={() =>
                  setPage((current) => Math.min(pageCount, current + 1))
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </footer>
        </div>
      </section>
    );
  }

  if (detailLoading) {
    return (
      <div className="flex min-h-28 items-center justify-center rounded-xl border bg-card">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
        <span className="ml-2 text-xs text-muted-foreground">
          Učitavanje klijenta…
        </span>
      </div>
    );
  }

  if (!detail || detailError) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3">
        <p className="text-xs text-destructive">
          {detailError ?? "Klijent nije pronađen."}
        </p>
        <div className="mt-2 flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDetailReload((current) => current + 1)}
          >
            Pokušaj ponovno
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setChoosing(true)}
          >
            Odaberi drugog
          </Button>
        </div>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="p-3.5">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
            {detail.name.slice(0, 1).toLocaleUpperCase("hr-HR")}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{detail.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  Klijent od{" "}
                  {formatInTimeZone(detail.createdAt, timeZone, "dd.MM.yyyy.")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px]"
                disabled={disabled}
                onClick={() => setChoosing(true)}
              >
                Promijeni
              </Button>
            </div>
            <div className="mt-2 grid gap-1 text-[11px] text-muted-foreground">
              <ContactLine icon={Phone} value={detail.phone} href="tel:" />
              <ContactLine icon={Mail} value={detail.email} href="mailto:" />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground">
            {detail.appointmentCount} ukupno
          </span>
          <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-700">
            {detail.completedCount} završeno
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-7 px-2 text-[11px] text-destructive hover:text-destructive"
            disabled={disabled}
            onClick={() => onClientChange(null)}
          >
            <Unlink className="mr-1 size-3.5" />
            Ukloni dodjelu
          </Button>
        </div>

        {detail.notes ? (
          <div className="mt-3 rounded-lg bg-muted/50 px-2.5 py-2">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <StickyNote className="size-3" />
              Interne bilješke
            </p>
            <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[11px] text-muted-foreground">
              {detail.notes}
            </p>
          </div>
        ) : null}
      </div>

      <Collapsible open={appointmentsOpen} onOpenChange={setAppointmentsOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between border-t bg-muted/20 px-3.5 py-2.5 text-left text-xs font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="flex items-center gap-2">
              <CalendarDays className="size-3.5 text-muted-foreground" />
              Prethodni i budući termini
            </span>
            <ChevronDown
              className={cn(
                "size-4 text-muted-foreground transition-transform",
                appointmentsOpen && "rotate-180",
              )}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ScrollArea className="h-56 border-t">
            <div className="space-y-4 p-3.5">
              <AppointmentGroup
                title="Budući"
                appointments={detail.futureAppointments}
                empty="Nema budućih termina."
                timeZone={timeZone}
              />
              <AppointmentGroup
                title="Prethodni"
                appointments={detail.pastAppointments}
                empty="Nema prethodnih termina."
                timeZone={timeZone}
              />
            </div>
          </ScrollArea>
        </CollapsibleContent>
      </Collapsible>

      <div className="flex justify-end border-t px-3.5 py-2">
        <Button
          asChild
          variant="link"
          size="sm"
          className="h-7 px-0 text-[11px]"
        >
          <Link href={adminPath(`klijenti/${detail.id}`)} target="_blank">
            Otvori profil
            <ExternalLink className="ml-1 size-3" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

function ContactLine({
  icon: Icon,
  value,
  href,
}: {
  icon: typeof Phone;
  value: string | null;
  href: "tel:" | "mailto:";
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Icon className="size-3.5 shrink-0" />
      {value ? (
        <a href={`${href}${value}`} className="truncate hover:underline">
          {value}
        </a>
      ) : (
        <span>Nije uneseno</span>
      )}
    </span>
  );
}

function AppointmentGroup({
  title,
  appointments,
  empty,
  timeZone,
}: {
  title: string;
  appointments: ClientAppointmentSummary[];
  empty: string;
  timeZone: string;
}) {
  return (
    <section>
      <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h4>
      {appointments.length === 0 ? (
        <p className="rounded-lg border border-dashed px-2.5 py-3 text-center text-[11px] text-muted-foreground">
          {empty}
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {appointments.map((appointment) => (
            <div key={appointment.id} className="px-2.5 py-2">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-[11px] font-semibold">
                  {appointment.serviceName}
                </p>
                <span className="shrink-0 text-[9px] font-medium text-muted-foreground">
                  {STATUS_LABELS[appointment.status] ?? appointment.status}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                {formatInTimeZone(
                  appointment.startTime,
                  timeZone,
                  "dd.MM.yyyy. HH:mm",
                )}
                –{formatInTimeZone(appointment.endTime, timeZone, "HH:mm")}
                {" · "}
                {appointment.workerName}
              </p>
              <p className="truncate text-[9px] text-muted-foreground/80">
                {appointment.locationName}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
