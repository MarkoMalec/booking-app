"use client";

import { useState } from "react";
import { LoaderCircle, Save, Scissors } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";

type LocationServiceItem = {
  id: number;
  name: string;
  categoryName: string | null;
  defaultPrice: number;
  defaultDuration: number;
  enabled: boolean;
  priceOverride: number | null;
  durationOverride: number | null;
  defaultSlotIntervalMinutes: number;
  slotIntervalMinutes: number | null;
};

export function LocationServiceManager({
  locationName,
  currency,
  initialServices,
  canManageBookingIntervals,
}: {
  locationName: string;
  currency: string;
  initialServices: LocationServiceItem[];
  canManageBookingIntervals: boolean;
}) {
  const [items, setItems] = useState(initialServices);
  const [savingId, setSavingId] = useState<number | null>(null);
  const router = useRouter();
  const update = (id: number, patch: Partial<LocationServiceItem>) =>
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  const save = async (item: LocationServiceItem) => {
    setSavingId(item.id);
    try {
      const response = await fetch(`/api/admin/location-services/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: item.enabled,
          priceOverride: item.priceOverride,
          durationOverride: item.durationOverride,
          ...(canManageBookingIntervals
            ? { slotIntervalMinutes: item.slotIntervalMinutes }
            : {}),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Usluga lokacije je spremljena.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSavingId(null);
    }
  };
  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">{locationName}</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
          Dostupnost usluga na lokaciji
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Uključite usluge iz poslovnog kataloga i po potrebi postavite lokalnu
          cijenu, trajanje ili razmak između rezervacija.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((item) => (
          <Card key={item.id} className="shadow-sm">
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="flex min-w-0 gap-3">
                <div className="shrink-0 rounded-lg bg-primary/10 p-2 text-primary">
                  <Scissors className="size-4" />
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base">{item.name}</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.categoryName ?? "Bez kategorije"}
                  </p>
                </div>
              </div>
              <Switch
                className="shrink-0"
                checked={item.enabled}
                onCheckedChange={(enabled) => update(item.id, { enabled })}
              />
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-muted-foreground">
                Lokalna cijena ({currency})
                <Input
                  className="mt-1"
                  type="number"
                  min="0"
                  placeholder={String(item.defaultPrice)}
                  value={item.priceOverride ?? ""}
                  onChange={(event) =>
                    update(item.id, {
                      priceOverride:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                />
              </label>
              <label className="text-xs text-muted-foreground">
                Lokalno trajanje (min)
                <Input
                  className="mt-1"
                  type="number"
                  min="5"
                  placeholder={String(item.defaultDuration)}
                  value={item.durationOverride ?? ""}
                  onChange={(event) =>
                    update(item.id, {
                      durationOverride:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                />
              </label>
              <label className="text-xs text-muted-foreground sm:col-span-2">
                Razmak početaka (min)
                <Input
                  className="mt-1"
                  type="number"
                  min="5"
                  max="120"
                  disabled={!canManageBookingIntervals || !item.enabled}
                  placeholder={String(item.defaultSlotIntervalMinutes)}
                  value={item.slotIntervalMinutes ?? ""}
                  onChange={(event) =>
                    update(item.id, {
                      slotIntervalMinutes:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                />
                <span className="mt-1 block">
                  Prazno koristi lokaciju ({item.defaultSlotIntervalMinutes}{" "}
                  min).
                </span>
              </label>
              <Button
                size="sm"
                className="sm:col-span-2"
                disabled={savingId !== null}
                onClick={() => void save(item)}
              >
                {savingId === item.id ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                Spremi
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
