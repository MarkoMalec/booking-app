"use client";

import { useMemo, useState } from "react";
import { LoaderCircle, MoreHorizontal, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { PageHeader } from "~/components/admin/page/PageHeader";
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
import { plural } from "~/lib/dashboard/labels";

type TransferStatus =
  "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED" | "REVOKED";

export type TransferItem = {
  id: string;
  workerName: string;
  sourceName: string;
  destinationName: string;
  requestKind: "OFFER" | "REQUEST";
  startsAt: string;
  endsAt: string;
  reason: string | null;
  status: TransferStatus;
  requestedByName: string;
  decidedByName: string | null;
  decisionNote: string | null;
  canApprove: boolean;
  canCancel: boolean;
  canRevoke: boolean;
};

export type TransferWorker = {
  id: number;
  name: string;
  homeLocationId: string;
};

export function TransferManager({
  activeLocation,
  locations,
  workers,
  transfers,
  canCreate,
  canChooseAnyLocation,
}: {
  activeLocation: { id: string; name: string };
  locations: Array<{ id: string; name: string }>;
  workers: TransferWorker[];
  transfers: TransferItem[];
  canCreate: boolean;
  canChooseAnyLocation: boolean;
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [now] = useState(() => new Date().toISOString());
  // Requests this person decides come first; everything still running next.
  const decide = transfers.filter((transfer) => transfer.canApprove);
  const current = transfers.filter(
    (transfer) =>
      !transfer.canApprove &&
      (transfer.status === "PENDING_APPROVAL" ||
        (transfer.status === "APPROVED" && transfer.endsAt > now)),
  );
  const history = transfers.filter(
    (transfer) => !decide.includes(transfer) && !current.includes(transfer),
  );

  return (
    <>
      <PageHeader
        destination="transfers"
        description="Privremeni rad djelatnika na drugoj lokaciji. Matična lokacija se ne mijenja."
        actions={
          canCreate && (
            <CreateTransferDialog
              key={activeLocation.id}
              activeLocation={activeLocation}
              locations={locations}
              workers={workers}
              canChooseAnyLocation={canChooseAnyLocation}
            />
          )
        }
      />
      {decide.length > 0 && (
        <TransferSection
          title="Čeka vašu odluku"
          count={<Badge variant="warn">{decide.length}</Badge>}
        >
          {decide.map((transfer) => (
            <TransferRow key={transfer.id} transfer={transfer} now={now} />
          ))}
        </TransferSection>
      )}
      <TransferSection
        title="Aktivni i nadolazeći"
        count={`${current.length} ${plural(current.length, "transfer", "transfera", "transfera")}`}
      >
        {current.length ? (
          current.map((transfer) => (
            <TransferRow key={transfer.id} transfer={transfer} now={now} />
          ))
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            Trenutno nema aktivnih ni nadolazećih transfera.
          </p>
        )}
      </TransferSection>
      {history.length > 0 &&
        (showHistory ? (
          <TransferSection title="Povijest" count={String(history.length)}>
            {history.map((transfer) => (
              <TransferRow key={transfer.id} transfer={transfer} now={now} />
            ))}
          </TransferSection>
        ) : (
          <Button
            variant="outline"
            className="w-fit"
            onClick={() => setShowHistory(true)}
          >
            Prikaži povijest ({history.length})
          </Button>
        ))}
    </>
  );
}

function TransferSection({
  title,
  count,
  children,
}: {
  title: string;
  count: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2.5 border-b px-5 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="text-sm text-muted-foreground">{count}</span>
      </div>
      <ul className="divide-y">{children}</ul>
    </Card>
  );
}

function CreateTransferDialog({
  activeLocation,
  locations,
  workers,
  canChooseAnyLocation,
}: {
  activeLocation: { id: string; name: string };
  locations: Array<{ id: string; name: string }>;
  workers: TransferWorker[];
  canChooseAnyLocation: boolean;
}) {
  const defaultOwnerSourceLocationId =
    workers.find((worker) => worker.homeLocationId === activeLocation.id)
      ?.homeLocationId ??
    workers[0]?.homeLocationId ??
    activeLocation.id;
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [kind, setKind] = useState<"OFFER" | "REQUEST">("OFFER");
  const [otherLocationId, setOtherLocationId] = useState("");
  const [ownerSourceLocationId, setOwnerSourceLocationId] = useState(
    defaultOwnerSourceLocationId,
  );
  const [ownerDestinationLocationId, setOwnerDestinationLocationId] = useState(
    defaultOwnerSourceLocationId !== activeLocation.id ? activeLocation.id : "",
  );
  const [workerId, setWorkerId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [reason, setReason] = useState("");
  const router = useRouter();
  const otherLocations = locations.filter(
    (location) => location.id !== activeLocation.id,
  );
  const sourceLocationId = canChooseAnyLocation
    ? ownerSourceLocationId
    : kind === "OFFER"
      ? activeLocation.id
      : otherLocationId;
  const destinationLocationId = canChooseAnyLocation
    ? ownerDestinationLocationId
    : kind === "OFFER"
      ? otherLocationId
      : activeLocation.id;
  const sourceLocationName = locations.find(
    (location) => location.id === sourceLocationId,
  )?.name;
  const eligibleWorkers = useMemo(
    () =>
      workers.filter((worker) => worker.homeLocationId === sourceLocationId),
    [sourceLocationId, workers],
  );
  const changeKind = (next: "OFFER" | "REQUEST") => {
    setKind(next);
    setOtherLocationId("");
    setWorkerId("");
  };
  const changeOwnerSource = (value: string) => {
    setOwnerSourceLocationId(value);
    setWorkerId("");
    if (ownerDestinationLocationId === value) {
      setOwnerDestinationLocationId("");
    }
  };
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerId: Number(workerId),
          sourceLocationId,
          destinationLocationId,
          requestKind: kind,
          startsAt,
          endsAt,
          reason,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Zahtjev nije spremljen.");
      toast.success("Zahtjev za transfer je poslan.");
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Zahtjev nije spremljen.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" />
        Novi transfer
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Novi privremeni transfer</DialogTitle>
          <DialogDescription>
            Druga strana mora odobriti zahtjev prije nego što djelatnik postane
            dostupan na odredištu.
          </DialogDescription>
        </DialogHeader>
        {canChooseAnyLocation ? (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
            Kao vlasnik možete izravno odabrati izvornu i odredišnu lokaciju.
            Djelatnikova matična lokacija ostaje nepromijenjena.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 rounded-xl bg-muted p-1 sm:grid-cols-2">
            <Button
              type="button"
              variant={kind === "OFFER" ? "secondary" : "ghost"}
              onClick={() => changeKind("OFFER")}
            >
              Pošalji djelatnika
            </Button>
            <Button
              type="button"
              variant={kind === "REQUEST" ? "secondary" : "ghost"}
              onClick={() => changeKind("REQUEST")}
            >
              Zatraži djelatnika
            </Button>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {canChooseAnyLocation ? (
            <>
              <Field label="Izvorna lokacija">
                <Select
                  value={ownerSourceLocationId}
                  onValueChange={changeOwnerSource} items={[...locations.map((location) => ({ value: location.id, label: <>{location.name}</> }))]}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Odaberite izvor" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        {location.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Odredišna lokacija">
                <Select
                  value={ownerDestinationLocationId}
                  onValueChange={setOwnerDestinationLocationId} items={[...locations
                                                        .filter(
                                                          (location) => location.id !== ownerSourceLocationId,
                                                        )
                                                        .map((location) => ({ value: location.id, label: <>{location.name}</> }))]}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Odaberite odredište" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations
                      .filter(
                        (location) => location.id !== ownerSourceLocationId,
                      )
                      .map((location) => (
                        <SelectItem key={location.id} value={location.id}>
                          {location.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
            </>
          ) : (
            <Field
              label={
                kind === "OFFER" ? "Odredišna lokacija" : "Izvorna lokacija"
              }
              className="sm:col-span-2"
            >
              <Select
                value={otherLocationId}
                onValueChange={(value) => {
                  setOtherLocationId(value);
                  setWorkerId("");
                }} items={[...otherLocations.map((location) => ({ value: location.id, label: <>{location.name}</> }))]}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Odaberite lokaciju" />
                </SelectTrigger>
                <SelectContent>
                  {otherLocations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <Field label="Djelatnik" className="sm:col-span-2">
            <Select
              value={workerId}
              onValueChange={setWorkerId}
              disabled={!sourceLocationId}
              items={eligibleWorkers.map((worker) => ({
                value: String(worker.id),
                label: worker.name,
              }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Odaberite djelatnika" />
              </SelectTrigger>
              <SelectContent>
                {eligibleWorkers.length ? (
                  eligibleWorkers.map((worker) => (
                    <SelectItem key={worker.id} value={String(worker.id)}>
                      {worker.name}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="__no_workers" disabled>
                    Nema djelatnika na izvornoj lokaciji
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {sourceLocationName && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Prikazuju se djelatnici čija je matična lokacija{" "}
                <span className="font-medium text-foreground">
                  {sourceLocationName}
                </span>
                .
              </p>
            )}
          </Field>
          <Field label="Početak">
            <Input
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
            />
          </Field>
          <Field label="Završetak">
            <Input
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
            />
          </Field>
          <Field label="Razlog / napomena" className="sm:col-span-2">
            <Textarea
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Odustani
          </Button>
          <Button
            onClick={save}
            disabled={
              saving ||
              !sourceLocationId ||
              !destinationLocationId ||
              !workerId ||
              !startsAt ||
              !endsAt
            }
          >
            {saving && <LoaderCircle className="size-4 animate-spin" />}Pošalji
            zahtjev
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const STATUS: Record<
  TransferStatus,
  { label: string; tone: BadgeProps["variant"] }
> = {
  PENDING_APPROVAL: { label: "Čeka odobrenje", tone: "warn" },
  APPROVED: { label: "Odobreno", tone: "info" },
  REJECTED: { label: "Odbijeno", tone: "bad" },
  CANCELLED: { label: "Otkazano", tone: "neutral" },
  REVOKED: { label: "Opozvano", tone: "neutral" },
};

/** "Ena Babić · Centar → Trešnjevka", dates and reason, then the decision. */
function TransferRow({
  transfer,
  now,
}: {
  transfer: TransferItem;
  now: string;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState<"REJECT" | "REVOKE" | null>(null);
  const [note, setNote] = useState("");
  const running =
    transfer.status === "APPROVED" &&
    transfer.startsAt <= now &&
    transfer.endsAt > now;
  const status = running
    ? { label: "Traje", tone: "ok" as const }
    : STATUS[transfer.status];

  const decide = async (action: "APPROVE" | "REJECT" | "CANCEL" | "REVOKE") => {
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/transfers/${transfer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Promjena nije uspjela.");
      toast.success("Status transfera je ažuriran.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Promjena nije uspjela.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {transfer.workerName}{" "}
          <span className="font-normal text-muted-foreground">
            · {transfer.sourceName} → {transfer.destinationName}
          </span>
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {formatRange(transfer.startsAt, transfer.endsAt)} ·{" "}
          {transfer.reason
            ? `„${transfer.reason}“`
            : `${transfer.requestKind === "OFFER" ? "Ponudu" : "Zahtjev"} poslao/la ${transfer.requestedByName}`}
          {transfer.decisionNote && ` · Odluka: ${transfer.decisionNote}`}
        </p>
      </div>
      {transfer.canApprove ? (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => setAsking("REJECT")}
          >
            Odbij
          </Button>
          <Button
            size="sm"
            disabled={saving}
            onClick={() => void decide("APPROVE")}
          >
            Odobri
          </Button>
        </>
      ) : (
        <>
          <Badge variant={status.tone}>{status.label}</Badge>
          {(transfer.canCancel || transfer.canRevoke) && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="icon" className="size-8" disabled={saving} aria-label={`Više za transfer: ${transfer.workerName}`} />}>
                <MoreHorizontal />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {transfer.canCancel && (
                  <DropdownMenuItem onClick={() => void decide("CANCEL")}>
                    Otkaži zahtjev
                  </DropdownMenuItem>
                )}
                {transfer.canRevoke && (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setAsking("REVOKE")}
                  >
                    Opozovi transfer
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      )}
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
        title={
          asking === "REVOKE"
            ? `Opozvati transfer: ${transfer.workerName}?`
            : `Odbiti transfer: ${transfer.workerName}?`
        }
        description={`${transfer.sourceName} → ${transfer.destinationName}, ${formatRange(transfer.startsAt, transfer.endsAt)}.`}
        confirmLabel={asking === "REVOKE" ? "Opozovi" : "Odbij"}
        destructive
        onConfirm={() => (asking ? decide(asking) : undefined)}
      >
        <div className="space-y-1.5">
          <Label htmlFor={`transfer-note-${transfer.id}`}>
            Napomena (nije obavezno)
          </Label>
          <Textarea
            id={`transfer-note-${transfer.id}`}
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </ConfirmDialog>
    </li>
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

const rangeFormat = new Intl.DateTimeFormat("hr-HR", {
  day: "numeric",
  month: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatRange(startsAt: string, endsAt: string) {
  return rangeFormat.formatRange(new Date(startsAt), new Date(endsAt));
}
