"use client";

import { useState } from "react";
import {
  Building2,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Plus,
} from "lucide-react";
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
import { Switch } from "~/components/ui/switch";

export type LocationManagerItem = {
  id: string;
  name: string;
  slug: string;
  addressLine1: string | null;
  addressLine2: string | null;
  postalCode: string | null;
  city: string | null;
  countryCode: string;
  contactEmail: string | null;
  contactPhone: string | null;
  timezone: string;
  publicBookingEnabled: boolean;
  workerCount: number;
  managerCount: number;
  upcomingAppointmentCount: number;
  canEdit: boolean;
};

type LocationFormValue = {
  name: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  countryCode: string;
  contactEmail: string;
  contactPhone: string;
  timezone: string;
  publicBookingEnabled: boolean;
};

const EMPTY_LOCATION: LocationFormValue = {
  name: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
  countryCode: "HR",
  contactEmail: "",
  contactPhone: "",
  timezone: "Europe/Zagreb",
  publicBookingEnabled: true,
};

export function LocationsManager({
  locations,
  canCreate,
  canArchive,
}: {
  locations: LocationManagerItem[];
  canCreate: boolean;
  canArchive: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary">Organizacija</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Lokacije
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Kontaktni i operativni podaci svake fizičke lokacije. Statistika i
            kalendar prate lokaciju odabranu u izborniku sa strane.
          </p>
        </div>
        {canCreate && <LocationDialog mode="create" />}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {locations.map((location) => (
          <Card key={location.id} className="border-border/70 shadow-sm">
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 rounded-xl bg-primary/10 p-2.5 text-primary">
                  <Building2 className="size-5" />
                </div>
                <div className="min-w-0">
                  <CardTitle className="truncate text-lg">
                    {location.name}
                  </CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    /{location.slug}
                  </p>
                </div>
              </div>
              {location.canEdit && (
                <div className="shrink-0">
                  <LocationDialog mode="edit" location={location} />
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  {formatLocationAddress(location)}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="size-4 shrink-0" />
                  <span className="min-w-0 truncate">
                    {location.contactPhone ?? "Telefon nije unesen"}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="size-4 shrink-0" />
                  <span className="min-w-0 break-all">
                    {location.contactEmail ?? "E-mail nije unesen"}
                  </span>
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 text-center">
                <Metric label="Djelatnici" value={location.workerCount} />
                <Metric label="Voditelji" value={location.managerCount} />
                <Metric
                  label="Nadolazeći"
                  value={location.upcomingAppointmentCount}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  Online rezervacije
                </span>
                <span
                  className={
                    location.publicBookingEnabled
                      ? "text-emerald-600"
                      : "text-muted-foreground"
                  }
                >
                  {location.publicBookingEnabled ? "Uključene" : "Isključene"}
                </span>
              </div>
              {canArchive && locations.length > 1 && (
                <ArchiveLocationButton location={location} />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function formatLocationAddress(location: LocationManagerItem) {
  const address = [location.addressLine1, location.postalCode, location.city]
    .filter(Boolean)
    .join(", ");
  return address.length ? address : "Adresa nije unesena";
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function LocationDialog({
  mode,
  location,
}: {
  mode: "create" | "edit";
  location?: LocationManagerItem;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [value, setValue] = useState<LocationFormValue>(() =>
    location
      ? {
          name: location.name,
          addressLine1: location.addressLine1 ?? "",
          addressLine2: location.addressLine2 ?? "",
          postalCode: location.postalCode ?? "",
          city: location.city ?? "",
          countryCode: location.countryCode,
          contactEmail: location.contactEmail ?? "",
          contactPhone: location.contactPhone ?? "",
          timezone: location.timezone,
          publicBookingEnabled: location.publicBookingEnabled,
        }
      : EMPTY_LOCATION,
  );
  const router = useRouter();
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        mode === "create"
          ? "/api/admin/locations"
          : `/api/admin/locations/${location!.id}`,
        {
          method: mode === "create" ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(value),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success(
        mode === "create" ? "Lokacija je dodana." : "Lokacija je spremljena.",
      );
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={mode === "create" ? "default" : "outline"}
          size={mode === "create" ? "default" : "sm"}
          className={mode === "create" ? "w-full sm:w-auto" : undefined}
        >
          {mode === "create" && <Plus className="size-4" />}
          {mode === "create" ? "Nova lokacija" : "Uredi"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Dodaj lokaciju" : `Uredi ${location?.name}`}
          </DialogTitle>
          <DialogDescription>
            Ovi podaci pripadaju fizičkoj lokaciji, ne pravnom subjektu.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <FormField label="Naziv lokacije" className="sm:col-span-2">
            <Input
              value={value.name}
              onChange={(event) =>
                setValue({ ...value, name: event.target.value })
              }
            />
          </FormField>
          <FormField label="Adresa">
            <Input
              value={value.addressLine1}
              onChange={(event) =>
                setValue({ ...value, addressLine1: event.target.value })
              }
            />
          </FormField>
          <FormField label="Dodatak adresi">
            <Input
              value={value.addressLine2}
              onChange={(event) =>
                setValue({ ...value, addressLine2: event.target.value })
              }
            />
          </FormField>
          <FormField label="Poštanski broj">
            <Input
              value={value.postalCode}
              onChange={(event) =>
                setValue({ ...value, postalCode: event.target.value })
              }
            />
          </FormField>
          <FormField label="Grad">
            <Input
              value={value.city}
              onChange={(event) =>
                setValue({ ...value, city: event.target.value })
              }
            />
          </FormField>
          <FormField label="Kontaktni e-mail">
            <Input
              type="email"
              value={value.contactEmail}
              onChange={(event) =>
                setValue({ ...value, contactEmail: event.target.value })
              }
            />
          </FormField>
          <FormField label="Kontaktni telefon">
            <Input
              value={value.contactPhone}
              onChange={(event) =>
                setValue({ ...value, contactPhone: event.target.value })
              }
            />
          </FormField>
          <FormField label="Vremenska zona">
            <Input
              value={value.timezone}
              onChange={(event) =>
                setValue({ ...value, timezone: event.target.value })
              }
            />
          </FormField>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <Label htmlFor="public-booking">Online rezervacije</Label>
            <Switch
              id="public-booking"
              checked={value.publicBookingEnabled}
              onCheckedChange={(checked) =>
                setValue({ ...value, publicBookingEnabled: checked })
              }
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Odustani
          </Button>
          <Button
            onClick={save}
            disabled={saving || value.name.trim().length < 2}
          >
            {saving && <LoaderCircle className="size-4 animate-spin" />}Spremi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FormField({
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

function ArchiveLocationButton({
  location,
}: {
  location: LocationManagerItem;
}) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const archive = async () => {
    if (
      !window.confirm(
        `Arhivirati lokaciju ${location.name}? Povijesni termini ostat će sačuvani.`,
      )
    )
      return;
    setSaving(true);
    const response = await fetch(`/api/admin/locations/${location.id}`, {
      method: "DELETE",
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) toast.error(body.error ?? "Arhiviranje nije uspjelo.");
    else {
      toast.success("Lokacija je arhivirana.");
      router.refresh();
    }
    setSaving(false);
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      className="w-full text-destructive hover:text-destructive"
      disabled={saving}
      onClick={archive}
    >
      {saving ? "Arhiviranje…" : "Arhiviraj lokaciju"}
    </Button>
  );
}
