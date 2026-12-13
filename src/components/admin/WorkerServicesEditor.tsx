"use client";

import { useState } from "react";
import {
  Clock3,
  LoaderCircle,
  Scissors,
  TimerReset,
  WalletCards,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { unattendedWindowApplies } from "~/lib/scheduling/unattendedWindow";

type ServiceOption = {
  id: number;
  name: string;
  categoryName: string | null;
  defaultDuration: number;
  price: number;
  enabled: boolean;
  customDuration: number | null;
  customPrice: number | null;
  defaultSlotIntervalMinutes: number;
  slotIntervalMinutes: number | null;
  /** From the business catalog; a custom duration can render it impossible. */
  unattendedOffsetMinutes: number | null;
  unattendedDurationMinutes: number | null;
};

export function WorkerServicesEditor({
  workerId,
  locationId,
  services: initialServices,
  currency,
  canManageBookingIntervals,
}: {
  workerId: number;
  /** Which location's services this is; needed in "Sve lokacije". */
  locationId: string;
  services: ServiceOption[];
  currency: string;
  canManageBookingIntervals: boolean;
}) {
  const [services, setServices] = useState(initialServices);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const update = (id: number, value: Partial<ServiceOption>) =>
    setServices((current) =>
      current.map((service) =>
        service.id === id ? { ...service, ...value } : service,
      ),
    );
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        `/api/admin/workers/${workerId}/services?locationId=${locationId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            services: services.map((service) => ({
              serviceId: service.id,
              enabled: service.enabled,
              customDuration: service.enabled ? service.customDuration : null,
              customPrice: service.enabled ? service.customPrice : null,
              ...(canManageBookingIntervals
                ? {
                    slotIntervalMinutes: service.enabled
                      ? service.slotIntervalMinutes
                      : null,
                  }
                : {}),
            })),
          }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Usluge djelatnika su spremljene.");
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
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">
          Usluge, individualna trajanja, cijene i razmaci
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Uključite usluge koje djelatnik pruža. Prazna individualna vrijednost
          koristi zadano trajanje, cijenu ili razmak usluge na lokaciji.
        </p>
      </div>
      {services.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Scissors className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 font-medium">Nema kreiranih usluga</p>
            <p className="text-sm text-muted-foreground">
              Prvo kreirajte usluge u postavkama salona.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {services.map((service) => (
            <Card
              key={service.id}
              className={
                service.enabled
                  ? "border-primary/30 shadow-xs"
                  : "bg-muted/20 shadow-none"
              }
            >
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{service.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {service.categoryName ?? "Bez kategorije"} ·{" "}
                      {new Intl.NumberFormat("hr-HR", {
                        style: "currency",
                        currency,
                      }).format(service.price)}
                    </CardDescription>
                  </div>
                  <Switch
                    checked={service.enabled}
                    onCheckedChange={(enabled) =>
                      update(service.id, { enabled })
                    }
                    aria-label={`Uključi ${service.name}`}
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-background p-3 sm:gap-3">
                  <Clock3 className="size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <Label htmlFor={`duration-${service.id}`}>
                      Trajanje za djelatnika
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Zadano: {service.defaultDuration} min
                    </p>
                  </div>
                  <Input
                    id={`duration-${service.id}`}
                    className="w-20 shrink-0 sm:w-24"
                    type="number"
                    min={5}
                    step={5}
                    disabled={!service.enabled}
                    value={service.customDuration ?? ""}
                    placeholder={String(service.defaultDuration)}
                    onChange={(event) =>
                      update(service.id, {
                        customDuration: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                  />
                  <span className="shrink-0 text-sm text-muted-foreground">
                    min
                  </span>
                </div>
                <div className="mt-3 flex min-w-0 items-center gap-2 rounded-lg border bg-background p-3 sm:gap-3">
                  <WalletCards className="size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <Label htmlFor={`price-${service.id}`}>
                      Cijena za djelatnika
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Zadano: {service.price} {currency}
                    </p>
                  </div>
                  <Input
                    id={`price-${service.id}`}
                    className="w-20 shrink-0 sm:w-24"
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={!service.enabled}
                    value={service.customPrice ?? ""}
                    placeholder={String(service.price)}
                    onChange={(event) =>
                      update(service.id, {
                        customPrice: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                  />
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {currency}
                  </span>
                </div>
                <div className="mt-3 flex min-w-0 items-center gap-2 rounded-lg border bg-background p-3 sm:gap-3">
                  <TimerReset className="size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <Label htmlFor={`slot-interval-${service.id}`}>
                      Razmak početaka za djelatnika
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Zadano za uslugu: {service.defaultSlotIntervalMinutes} min
                    </p>
                  </div>
                  <Input
                    id={`slot-interval-${service.id}`}
                    className="w-20 shrink-0 sm:w-24"
                    type="number"
                    min={5}
                    max={120}
                    disabled={!service.enabled || !canManageBookingIntervals}
                    value={service.slotIntervalMinutes ?? ""}
                    placeholder={String(service.defaultSlotIntervalMinutes)}
                    onChange={(event) =>
                      update(service.id, {
                        slotIntervalMinutes: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                  />
                  <span className="shrink-0 text-sm text-muted-foreground">
                    min
                  </span>
                </div>
                {service.enabled && service.customDuration !== null && (
                  <p className="mt-2 text-xs font-medium text-primary">
                    Individualno trajanje: {service.customDuration} min
                  </p>
                )}
                {service.enabled &&
                  service.customDuration !== null &&
                  !unattendedWindowApplies(
                    {
                      unattendedOffsetMinutes: service.unattendedOffsetMinutes,
                      unattendedDurationMinutes:
                        service.unattendedDurationMinutes,
                    },
                    service.customDuration,
                  ) &&
                  service.unattendedDurationMinutes !== null && (
                    <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                      Uz ovo trajanje usluga nema mjesta za međutermin —
                      djelatnik ostaje zauzet cijeli termin.
                    </p>
                  )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <Button className="w-full sm:w-auto" onClick={save} disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" />}Spremi usluge
        </Button>
      </div>
    </div>
  );
}
