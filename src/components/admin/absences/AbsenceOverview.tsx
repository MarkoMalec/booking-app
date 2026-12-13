"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarRange,
  Clock3,
  ExternalLink,
  GraduationCap,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Umbrella,
  UsersRound,
} from "lucide-react";
import toast from "react-hot-toast";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { cn } from "~/lib/utils";
import { useAdminPath } from "~/lib/admin/useAdminPath";

export type AbsenceType = "VACATION" | "SICKNESS" | "TIME_OFF" | "TRAINING";

export type AbsenceRecord = {
  id: number;
  workerId: number;
  locationId: string | null;
  type: AbsenceType;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  worker: {
    color: string | null;
    user: {
      id: string;
      name: string | null;
      image: string | null;
    };
  };
  location: {
    id: string;
    name: string;
    timezone: string;
  } | null;
};

type WorkerOption = {
  id: number;
  userId: string;
  name: string;
  image: string | null;
  color: string | null;
  locationIds: string[];
};

type LocationOption = {
  id: string;
  name: string;
  timezone: string;
};

const TYPE_META: Record<
  AbsenceType,
  {
    label: string;
    shortLabel: string;
    className: string;
    icon: typeof Umbrella;
  }
> = {
  VACATION: {
    label: "Godišnji odmor",
    shortLabel: "Godišnji",
    className: "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300",
    icon: Umbrella,
  },
  SICKNESS: {
    label: "Bolovanje",
    shortLabel: "Bolovanja",
    className:
      "bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-300",
    icon: Stethoscope,
  },
  TIME_OFF: {
    label: "Slobodno vrijeme",
    shortLabel: "Slobodno",
    className:
      "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300",
    icon: Clock3,
  },
  TRAINING: {
    label: "Edukacija",
    shortLabel: "Edukacije",
    className:
      "bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300",
    icon: GraduationCap,
  },
};

const FILTERS: Array<{ value: "ALL" | AbsenceType; label: string }> = [
  { value: "ALL", label: "Sve" },
  { value: "VACATION", label: "Godišnji odmori" },
  { value: "SICKNESS", label: "Bolovanja" },
  { value: "TIME_OFF", label: "Slobodno" },
  { value: "TRAINING", label: "Edukacije" },
];

type AbsenceFormValue = {
  id?: number;
  workerId: string;
  locationId: string;
  type: AbsenceType;
  startsAt: string;
  endsAt: string;
  reason: string;
};

function toLocalInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function newRange() {
  const start = new Date();
  start.setHours(start.getHours() + 1, 0, 0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + 8);
  return {
    startsAt: toLocalInput(start.toISOString()),
    endsAt: toLocalInput(end.toISOString()),
  };
}

function initials(name: string | null) {
  return (name ?? "Djelatnik")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatRange(absence: AbsenceRecord) {
  const timezone = absence.location?.timezone ?? "Europe/Zagreb";
  const date = new Intl.DateTimeFormat("hr-HR", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const time = new Intl.DateTimeFormat("hr-HR", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  });
  const startsAt = new Date(absence.startsAt);
  const endsAt = new Date(absence.endsAt);
  const sameDay = date.format(startsAt) === date.format(endsAt);
  return sameDay
    ? `${date.format(startsAt)}, ${time.format(startsAt)}–${time.format(endsAt)}`
    : `${date.format(startsAt)}, ${time.format(startsAt)} – ${date.format(endsAt)}, ${time.format(endsAt)}`;
}

function durationLabel(absence: AbsenceRecord) {
  const milliseconds =
    new Date(absence.endsAt).getTime() - new Date(absence.startsAt).getTime();
  const hours = Math.max(1, Math.round(milliseconds / 3_600_000));
  if (hours < 24) return `${hours} h`;
  const days = Math.max(1, Math.ceil(hours / 24));
  return `${days} ${days === 1 ? "dan" : "dana"}`;
}

function statusOf(absence: AbsenceRecord, now: number) {
  const start = new Date(absence.startsAt).getTime();
  const end = new Date(absence.endsAt).getTime();
  if (start <= now && end > now) return "CURRENT" as const;
  if (start > now) return "UPCOMING" as const;
  return "PAST" as const;
}

export function AbsenceOverview({
  initialAbsences,
  workers,
  locations,
  activeLocationId,
  canManageLocationIds,
  initialType = "ALL",
  initialWorkerId = "ALL",
  initialYear,
  availableYears,
}: {
  initialAbsences: AbsenceRecord[];
  workers: WorkerOption[];
  locations: LocationOption[];
  activeLocationId: string | null;
  canManageLocationIds: string[];
  initialType?: "ALL" | AbsenceType;
  initialWorkerId?: string;
  initialYear: number;
  availableYears: number[];
}) {
  const scopedAdminPath = useAdminPath();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [absences, setAbsences] = useState(initialAbsences);
  const [typeFilter, setTypeFilter] = useState<"ALL" | AbsenceType>(
    initialType,
  );
  const [workerFilter, setWorkerFilter] = useState(initialWorkerId);
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(String(initialYear));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<AbsenceFormValue | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const manageableLocations = locations.filter((location) =>
    canManageLocationIds.includes(location.id),
  );
  const now = Date.now();
  const changeYear = (value: string) => {
    setYear(value);
    const next = new URLSearchParams(searchParams.toString());
    next.set("year", value);
    router.replace(`${pathname}?${next.toString()}`);
  };

  const filteredAbsences = useMemo(() => {
    const selectedYear = Number(year);
    const yearStart = new Date(selectedYear, 0, 1).getTime();
    const yearEnd = new Date(selectedYear + 1, 0, 1).getTime();
    const normalizedQuery = query.trim().toLocaleLowerCase("hr");
    return absences
      .filter((absence) => {
        const overlapsYear =
          new Date(absence.startsAt).getTime() < yearEnd &&
          new Date(absence.endsAt).getTime() >= yearStart;
        return (
          overlapsYear &&
          (typeFilter === "ALL" || absence.type === typeFilter) &&
          (workerFilter === "ALL" ||
            String(absence.workerId) === workerFilter) &&
          (!normalizedQuery ||
            (absence.worker.user.name ?? "")
              .toLocaleLowerCase("hr")
              .includes(normalizedQuery) ||
            (absence.reason ?? "")
              .toLocaleLowerCase("hr")
              .includes(normalizedQuery) ||
            (absence.location?.name ?? "")
              .toLocaleLowerCase("hr")
              .includes(normalizedQuery))
        );
      })
      .sort((left, right) => {
        const rank = { CURRENT: 0, UPCOMING: 1, PAST: 2 };
        const leftStatus = statusOf(left, now);
        const rightStatus = statusOf(right, now);
        if (leftStatus !== rightStatus)
          return rank[leftStatus] - rank[rightStatus];
        const direction = leftStatus === "PAST" ? -1 : 1;
        return (
          (new Date(left.startsAt).getTime() -
            new Date(right.startsAt).getTime()) *
          direction
        );
      });
  }, [absences, now, query, typeFilter, workerFilter, year]);

  const yearAbsences = absences.filter((absence) => {
    const selectedYear = Number(year);
    const yearStart = new Date(selectedYear, 0, 1).getTime();
    const yearEnd = new Date(selectedYear + 1, 0, 1).getTime();
    return (
      new Date(absence.startsAt).getTime() < yearEnd &&
      new Date(absence.endsAt).getTime() >= yearStart
    );
  });
  const stats = [
    {
      label: "Trenutno odsutni",
      value: absences.filter((absence) => statusOf(absence, now) === "CURRENT")
        .length,
      icon: UsersRound,
    },
    {
      label: "Nadolazeće",
      value: yearAbsences.filter(
        (absence) => statusOf(absence, now) === "UPCOMING",
      ).length,
      icon: CalendarClock,
    },
    {
      label: `Godišnji ${year}.`,
      value: yearAbsences.filter((absence) => absence.type === "VACATION")
        .length,
      icon: Umbrella,
    },
    {
      label: `Bolovanja ${year}.`,
      value: yearAbsences.filter((absence) => absence.type === "SICKNESS")
        .length,
      icon: Stethoscope,
    },
  ];

  const openCreate = (preferredType: AbsenceType = "VACATION") => {
    const locationId =
      (activeLocationId && canManageLocationIds.includes(activeLocationId)
        ? activeLocationId
        : manageableLocations[0]?.id) ?? "";
    const worker = workers.find((entry) =>
      entry.locationIds.includes(locationId),
    );
    setForm({
      workerId: worker ? String(worker.id) : "",
      locationId,
      type: preferredType,
      ...newRange(),
      reason: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (absence: AbsenceRecord) => {
    if (
      !absence.locationId ||
      !canManageLocationIds.includes(absence.locationId)
    )
      return;
    setForm({
      id: absence.id,
      workerId: String(absence.workerId),
      locationId: absence.locationId,
      type: absence.type,
      startsAt: toLocalInput(absence.startsAt),
      endsAt: toLocalInput(absence.endsAt),
      reason: absence.reason ?? "",
    });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form) return;
    const workerId = Number(form.workerId);
    const startsAt = new Date(form.startsAt);
    const endsAt = new Date(form.endsAt);
    if (
      !Number.isInteger(workerId) ||
      !form.locationId ||
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime()) ||
      startsAt >= endsAt
    ) {
      toast.error("Odaberite djelatnika i unesite ispravan vremenski raspon.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        form.id
          ? `/api/admin/scheduling/absences/${form.id}`
          : "/api/admin/scheduling/absences",
        {
          method: form.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workerId,
            locationId: form.locationId,
            type: form.type,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            reason: form.reason.trim(),
          }),
        },
      );
      const body = (await response.json()) as AbsenceRecord & {
        error?: string;
      };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje odsutnosti nije uspjelo.");
      setAbsences((current) =>
        form.id
          ? current.map((absence) => (absence.id === form.id ? body : absence))
          : [...current, body],
      );
      setDialogOpen(false);
      setForm(null);
      toast.success(
        form.id ? "Odsutnost je ažurirana." : "Odsutnost je dodana.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Spremanje odsutnosti nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!form?.id) return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/admin/scheduling/absences/${form.id}`,
        {
          method: "DELETE",
        },
      );
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Brisanje odsutnosti nije uspjelo.");
      }
      setAbsences((current) =>
        current.filter((absence) => absence.id !== form.id),
      );
      setDialogOpen(false);
      setForm(null);
      toast.success("Odsutnost je uklonjena.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Brisanje odsutnosti nije uspjelo.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const availableWorkers = form
    ? workers.filter((worker) => worker.locationIds.includes(form.locationId))
    : [];

  return (
    <div className="mx-auto w-full min-w-0 max-w-(--breakpoint-2xl) space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary">Tim i dostupnost</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Odsutnosti
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Godišnji odmori, bolovanja i ostale odsutnosti cijelog tima na
            jednom mjestu. Svaka promjena vidljiva je i na profilu djelatnika.
          </p>
        </div>
        {manageableLocations.length > 0 && (
          <Button
            className="w-full shrink-0 sm:w-auto"
            onClick={() =>
              openCreate(typeFilter === "ALL" ? "VACATION" : typeFilter)
            }
          >
            <Plus /> Dodaj odsutnost
          </Button>
        )}
      </div>

      {!activeLocationId && (
        <div className="flex items-start gap-3 rounded-xl border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
          Prikazujete odsutnosti kroz sve dostupne lokacije. Lokaciju možete
          odabrati prilikom dodavanja ili uređivanja.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="shadow-xs">
            <CardContent className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
              <div className="shrink-0 rounded-xl bg-primary/10 p-2 text-primary sm:p-2.5">
                <stat.icon className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-semibold tabular-nums">
                  {stat.value}
                </p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <CardTitle>Pregled tima</CardTitle>
              <CardDescription className="mt-1">
                Filtrirajte po vrsti, djelatniku ili godini.
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_minmax(0,180px)_minmax(0,110px)]">
              <div className="relative sm:col-span-2 xl:col-span-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Pretraži tim ili napomenu"
                  className="pl-9"
                />
              </div>
              <Select value={workerFilter} onValueChange={setWorkerFilter} items={[{ value: "ALL", label: <>Svi djelatnici</> }, ...workers.map((worker) => ({ value: String(worker.id), label: <>{worker.name}</> }))]}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Svi djelatnici</SelectItem>
                  {workers.map((worker) => (
                    <SelectItem key={worker.id} value={String(worker.id)}>
                      {worker.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={year} onValueChange={changeYear} items={[...availableYears.map((value) => ({ value: String(value), label: <>{value}.</> }))]}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableYears.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value}.
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-3 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setTypeFilter(filter.value)}
                className={cn(
                  "min-w-fit shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground",
                  typeFilter === filter.value &&
                    "bg-background text-foreground shadow-xs",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {filteredAbsences.length === 0 ? (
            <div className="rounded-xl border border-dashed py-14 text-center">
              <CalendarRange className="mx-auto size-7 text-muted-foreground" />
              <p className="mt-3 font-medium">Nema odsutnosti za ovaj prikaz</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Promijenite filtre ili dodajte novu odsutnost.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {filteredAbsences.map((absence) => {
                const meta = TYPE_META[absence.type];
                const Icon = meta.icon;
                const status = statusOf(absence, now);
                const canEdit = Boolean(
                  absence.locationId &&
                    canManageLocationIds.includes(absence.locationId),
                );
                return (
                  <article
                    key={absence.id}
                    className="grid min-w-0 gap-3 py-4 first:pt-0 last:pb-0 lg:grid-cols-[minmax(220px,1fr)_minmax(260px,1.25fr)_minmax(150px,.7fr)_auto] lg:items-center lg:gap-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="size-10 border">
                        <AvatarImage
                          src={absence.worker.user.image ?? undefined}
                        />
                        <AvatarFallback>
                          {initials(absence.worker.user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <Link
                          href={scopedAdminPath(
                            `djelatnici/${absence.worker.user.id}/raspored`,
                          )}
                          className="group flex items-center gap-1 font-medium hover:text-primary"
                        >
                          <span className="truncate">
                            {absence.worker.user.name ??
                              `Djelatnik ${absence.workerId}`}
                          </span>
                          <ExternalLink className="size-3 opacity-0 transition group-hover:opacity-100" />
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3" />{" "}
                          {absence.location?.name ?? "Sve lokacije"}
                        </p>
                      </div>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
                            meta.className,
                          )}
                        >
                          <Icon className="size-3.5" /> {meta.label}
                        </span>
                        {status !== "PAST" && (
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-[11px] font-semibold uppercase tracking-wide",
                              status === "CURRENT"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {status === "CURRENT" ? "Trenutno" : "Nadolazeće"}
                          </span>
                        )}
                      </div>
                      {absence.reason && (
                        <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">
                          {absence.reason}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium tabular-nums">
                        {formatRange(absence)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {durationLabel(absence)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!canEdit}
                      onClick={() => openEdit(absence)}
                      className="w-full sm:w-auto sm:justify-self-start lg:justify-self-end"
                    >
                      <Pencil className="size-3.5" /> Uredi
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!saving && !deleting) {
            setDialogOpen(open);
            if (!open) setForm(null);
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {form?.id ? "Uredi odsutnost" : "Dodaj odsutnost"}
            </DialogTitle>
            <DialogDescription>
              Promjena odmah utječe na dostupnost djelatnika za rezervacije.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="grid gap-4 py-2 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block">Lokacija</Label>
                <Select
                  value={form.locationId}
                  onValueChange={(locationId) => {
                    const firstWorker = workers.find((worker) =>
                      worker.locationIds.includes(locationId),
                    );
                    const currentWorkerIsAvailable = workers.some(
                      (worker) =>
                        String(worker.id) === form.workerId &&
                        worker.locationIds.includes(locationId),
                    );
                    setForm({
                      ...form,
                      locationId,
                      workerId: currentWorkerIsAvailable
                        ? form.workerId
                        : firstWorker
                          ? String(firstWorker.id)
                          : "",
                    });
                  }}
                  disabled={Boolean(activeLocationId)} items={[...manageableLocations.map((location) => ({ value: location.id, label: <>{location.name}</> }))]}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Odaberite lokaciju" />
                  </SelectTrigger>
                  <SelectContent>
                    {manageableLocations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        {location.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1.5 block">Djelatnik</Label>
                <Select
                  value={form.workerId}
                  onValueChange={(workerId) => setForm({ ...form, workerId })} items={[...availableWorkers.map((worker) => ({ value: String(worker.id), label: <>{worker.name}</> }))]}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Odaberite djelatnika" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableWorkers.map((worker) => (
                      <SelectItem key={worker.id} value={String(worker.id)}>
                        {worker.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label className="mb-1.5 block">Vrsta odsutnosti</Label>
                <Select
                  value={form.type}
                  onValueChange={(type: AbsenceType) =>
                    setForm({ ...form, type })
                  } items={[...(
                                                        Object.entries(TYPE_META) as Array<
                                                          [AbsenceType, (typeof TYPE_META)[AbsenceType]]
                                                        >
                                                      ).map(([value, meta]) => ({ value: value, label: <>{meta.label}</> }))]}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      Object.entries(TYPE_META) as Array<
                        [AbsenceType, (typeof TYPE_META)[AbsenceType]]
                      >
                    ).map(([value, meta]) => (
                      <SelectItem key={value} value={value}>
                        {meta.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1.5 block">Od</Label>
                <Input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) =>
                    setForm({ ...form, startsAt: event.target.value })
                  }
                />
              </div>
              <div>
                <Label className="mb-1.5 block">Do</Label>
                <Input
                  type="datetime-local"
                  min={form.startsAt}
                  value={form.endsAt}
                  onChange={(event) =>
                    setForm({ ...form, endsAt: event.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="mb-1.5 block">Napomena</Label>
                <Input
                  value={form.reason}
                  maxLength={160}
                  placeholder="Npr. odobreno prema dogovoru (opcionalno)"
                  onChange={(event) =>
                    setForm({ ...form, reason: event.target.value })
                  }
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            <div>
              {form?.id && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={remove}
                  disabled={saving || deleting}
                >
                  {deleting ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <Trash2 />
                  )}
                  Ukloni
                </Button>
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving || deleting}
              >
                Odustani
              </Button>
              <Button
                type="button"
                onClick={save}
                disabled={saving || deleting}
              >
                {saving && <LoaderCircle className="animate-spin" />}
                Spremi odsutnost
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
