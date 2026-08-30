"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Check, Clock3, LoaderCircle, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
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

type TransferStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "REVOKED";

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
  const [filter, setFilter] = useState<"ACTIVE" | "ALL">("ACTIVE");
  const visible = transfers.filter(
    (transfer) =>
      filter === "ALL" ||
      transfer.status === "PENDING_APPROVAL" ||
      transfer.status === "APPROVED",
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary">Privremeno osoblje</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Transferi djelatnika
          </h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Pošaljite djelatnika iz {activeLocation.name} ili zatražite pomoć s
            druge lokacije. Matična lokacija djelatnika ostaje nepromijenjena.
          </p>
        </div>
        {canCreate && (
          <CreateTransferDialog
            key={activeLocation.id}
            activeLocation={activeLocation}
            locations={locations}
            workers={workers}
            canChooseAnyLocation={canChooseAnyLocation}
          />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={filter === "ACTIVE" ? "default" : "outline"}
          onClick={() => setFilter("ACTIVE")}
        >
          Aktivni i na čekanju
        </Button>
        <Button
          size="sm"
          variant={filter === "ALL" ? "default" : "outline"}
          onClick={() => setFilter("ALL")}
        >
          Cijela povijest
        </Button>
      </div>
      {visible.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center">
            <Clock3 className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 font-medium">Nema transfera u ovom prikazu</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Novi zahtjevi i odluke pojavit će se ovdje.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((transfer) => (
            <TransferCard key={transfer.id} transfer={transfer} />
          ))}
        </div>
      )}
    </div>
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
      <DialogTrigger asChild>
        <Button className="w-full sm:w-auto">
          <Plus className="size-4" />
          Novi transfer
        </Button>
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
                  onValueChange={changeOwnerSource}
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
                  onValueChange={setOwnerDestinationLocationId}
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
                }}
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

function TransferCard({ transfer }: { transfer: TransferItem }) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle className="text-lg">{transfer.workerName}</CardTitle>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{transfer.sourceName}</span>
            <ArrowRight className="size-4 shrink-0" />
            <span>{transfer.destinationName}</span>
          </p>
        </div>
        <StatusBadge status={transfer.status} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <p>
            <span className="text-muted-foreground">Od:</span>{" "}
            {formatDate(transfer.startsAt)}
          </p>
          <p>
            <span className="text-muted-foreground">Do:</span>{" "}
            {formatDate(transfer.endsAt)}
          </p>
        </div>
        {transfer.reason && (
          <p className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
            {transfer.reason}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {transfer.requestKind === "OFFER" ? "Ponudu" : "Zahtjev"} je poslao/la{" "}
          {transfer.requestedByName}.
        </p>
        {transfer.decisionNote && (
          <p className="text-xs text-muted-foreground">
            Odluka: {transfer.decisionNote}
          </p>
        )}
        <TransferActions transfer={transfer} />
      </CardContent>
    </Card>
  );
}

function TransferActions({ transfer }: { transfer: TransferItem }) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const decide = async (action: "APPROVE" | "REJECT" | "CANCEL" | "REVOKE") => {
    const note =
      action === "REJECT" || action === "REVOKE"
        ? (window.prompt("Opcionalna napomena:") ?? "")
        : "";
    setSaving(true);
    const response = await fetch(`/api/admin/transfers/${transfer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, note }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) toast.error(body.error ?? "Promjena nije uspjela.");
    else {
      toast.success("Status transfera je ažuriran.");
      router.refresh();
    }
    setSaving(false);
  };
  if (!transfer.canApprove && !transfer.canCancel && !transfer.canRevoke)
    return null;
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
      {transfer.canCancel && (
        <Button
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={() => void decide("CANCEL")}
        >
          Otkaži zahtjev
        </Button>
      )}
      {transfer.canApprove && (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => void decide("REJECT")}
          >
            <X className="size-4" />
            Odbij
          </Button>
          <Button
            size="sm"
            disabled={saving}
            onClick={() => void decide("APPROVE")}
          >
            <Check className="size-4" />
            Odobri
          </Button>
        </>
      )}
      {transfer.canRevoke && (
        <Button
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={() => void decide("REVOKE")}
        >
          Opozovi transfer
        </Button>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: TransferStatus }) {
  const labels: Record<TransferStatus, string> = {
    PENDING_APPROVAL: "Čeka odobrenje",
    APPROVED: "Odobreno",
    REJECTED: "Odbijeno",
    CANCELLED: "Otkazano",
    REVOKED: "Opozvano",
  };
  const colors: Record<TransferStatus, string> = {
    PENDING_APPROVAL: "bg-amber-100 text-amber-800",
    APPROVED: "bg-emerald-100 text-emerald-800",
    REJECTED: "bg-red-100 text-red-800",
    CANCELLED: "bg-muted text-muted-foreground",
    REVOKED: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${colors[status]}`}
    >
      {labels[status]}
    </span>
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("hr-HR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
