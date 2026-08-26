"use client";

import { useMemo, useState } from "react";
import { Check, LoaderCircle, MapPin, RotateCcw, Save } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import type { PublicBookingAppearanceDto } from "~/lib/public-booking/contracts";
import {
  bookingAppearanceSchema,
  bookingFontStack,
  DEFAULT_BOOKING_APPEARANCE,
  hexToHslChannels,
  readableForeground,
} from "~/lib/public-booking/appearance";

type Appearance = PublicBookingAppearanceDto;

const PRESETS: Array<{ label: string; value: Partial<Appearance> }> = [
  {
    label: "Topli salon",
    value: {
      primaryColor: "#E5B585",
      backgroundColor: "#F7F5F2",
      surfaceColor: "#FFFFFF",
      borderColor: "#E4E4E7",
      summaryColor: "#F4F4FF",
      textColor: "#18181B",
    },
  },
  {
    label: "Čisto i neutralno",
    value: {
      primaryColor: "#171717",
      backgroundColor: "#F5F5F5",
      surfaceColor: "#FFFFFF",
      borderColor: "#E5E5E5",
      summaryColor: "#F1F5F9",
      textColor: "#171717",
    },
  },
  {
    label: "Nježna ružičasta",
    value: {
      primaryColor: "#B76E79",
      backgroundColor: "#FFF8F8",
      surfaceColor: "#FFFFFF",
      borderColor: "#E9D7DB",
      summaryColor: "#FCEDEF",
      textColor: "#2B1D20",
    },
  },
];

export function BookingAppearanceForm({
  businessName,
  initialValue,
}: {
  businessName: string;
  initialValue: Appearance;
}) {
  const [value, setValue] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const [savedValue, setSavedValue] = useState(initialValue);
  const hasChanges = JSON.stringify(value) !== JSON.stringify(savedValue);
  const validation = useMemo(
    () => bookingAppearanceSchema.safeParse(value),
    [value],
  );

  const save = async () => {
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? "Provjerite boje.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/booking-appearance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const body = (await response.json()) as Appearance & { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje izgleda nije uspjelo.");
      setValue(body);
      setSavedValue(body);
      toast.success("Izgled forme je spremljen.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 pb-24">
      <div>
        <p className="text-sm font-medium text-primary">Javne rezervacije</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Izgled booking forme
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Sigurne postavke brenda primjenjuju se na samostalnu stranicu i
          iframe. Način integracije — puna stranica, blok ili plutajući gumb —
          ostaje odgovornost web-stranice, pa forma zadržava istu funkcionalnost
          i izolirane stilove u svakom načinu prikaza.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Brzi stilovi</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="outline"
                  onClick={() => setValue({ ...value, ...preset.value })}
                >
                  {preset.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Boje</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <ColorField
                label="Glavna boja"
                value={value.primaryColor}
                onChange={(color) =>
                  setValue({ ...value, primaryColor: color })
                }
              />
              <ColorField
                label="Pozadina forme"
                value={value.surfaceColor}
                onChange={(color) =>
                  setValue({ ...value, surfaceColor: color })
                }
              />
              <ColorField
                label="Obrubi i polja"
                value={value.borderColor}
                onChange={(color) => setValue({ ...value, borderColor: color })}
              />
              <ColorField
                label="Sažetak rezervacije"
                value={value.summaryColor}
                onChange={(color) =>
                  setValue({ ...value, summaryColor: color })
                }
              />
              <ColorField
                label="Tekst"
                value={value.textColor}
                onChange={(color) => setValue({ ...value, textColor: color })}
              />
              {!validation.success && (
                <p className="self-end text-sm text-destructive">
                  {validation.error.issues[0]?.message}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Oblik i gustoća</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Tipografija</Label>
                <Select
                  value={value.fontFamily}
                  onValueChange={(fontFamily: Appearance["fontFamily"]) =>
                    setValue({ ...value, fontFamily })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="POPPINS">Poppins</SelectItem>
                    <SelectItem value="SYSTEM">Sistemski font</SelectItem>
                    <SelectItem value="SERIF">Elegantni serif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Razmak elemenata</Label>
                <Select
                  value={value.density}
                  onValueChange={(density: Appearance["density"]) =>
                    setValue({ ...value, density })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="COMFORTABLE">Prostrano</SelectItem>
                    <SelectItem value="COMPACT">Kompaktno</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="booking-radius">Zaobljenje</Label>
                  <span className="text-sm text-muted-foreground">
                    {value.cornerRadius}px
                  </span>
                </div>
                <input
                  id="booking-radius"
                  type="range"
                  min={0}
                  max={32}
                  step={2}
                  value={value.cornerRadius}
                  className="w-full accent-primary"
                  onChange={(event) =>
                    setValue({
                      ...value,
                      cornerRadius: Number(event.target.value),
                    })
                  }
                />
              </div>
              <ToggleField
                label="Prikaži kontakt lokacije"
                checked={value.showLocationContact}
                onCheckedChange={(showLocationContact) =>
                  setValue({ ...value, showLocationContact })
                }
              />
              <ToggleField
                label="Prikaži fotografije djelatnika"
                checked={value.showWorkerImages}
                onCheckedChange={(showWorkerImages) =>
                  setValue({ ...value, showWorkerImages })
                }
              />
              <ToggleField
                label="Sjena kartice"
                checked={value.cardShadow}
                onCheckedChange={(cardShadow) =>
                  setValue({ ...value, cardShadow })
                }
              />
            </CardContent>
          </Card>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <BookingPreview businessName={businessName} appearance={value} />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => setValue(DEFAULT_BOOKING_APPEARANCE)}
          >
            <RotateCcw className="mr-2 size-4" />
            Zadane postavke
          </Button>
          <Button
            type="button"
            disabled={!hasChanges || saving || !validation.success}
            onClick={() => void save()}
          >
            {saving ? (
              <LoaderCircle className="mr-2 size-4 animate-spin" />
            ) : hasChanges ? (
              <Save className="mr-2 size-4" />
            ) : (
              <Check className="mr-2 size-4" />
            )}
            {hasChanges ? "Spremi izgled" : "Spremljeno"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input
          aria-label={`${label} birač`}
          type="color"
          value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#000000"}
          className="h-10 w-14 cursor-pointer p-1"
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
        <Input
          value={value}
          maxLength={7}
          spellCheck={false}
          className="font-mono uppercase"
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
      </div>
    </div>
  );
}

function ToggleField({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl border p-3 text-sm font-medium">
      {label}
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}

function BookingPreview({
  businessName,
  appearance,
}: {
  businessName: string;
  appearance: Appearance;
}) {
  const foreground = readableForeground(appearance.primaryColor);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Pregled uživo</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          className="p-5"
          style={{
            background: appearance.surfaceColor,
            color: appearance.textColor,
            fontFamily: bookingFontStack(appearance.fontFamily),
            borderRadius: appearance.cornerRadius,
          }}
        >
          <div
            className="grid gap-4 p-4 sm:grid-cols-[1fr_150px]"
            style={{
              background: appearance.surfaceColor,
              border: `1px solid ${appearance.borderColor}`,
              borderRadius: appearance.cornerRadius,
              boxShadow: appearance.cardShadow
                ? "0 12px 30px rgba(15, 23, 42, 0.12)"
                : "none",
              padding: appearance.density === "COMPACT" ? 12 : 20,
              ["--primary" as string]: hexToHslChannels(
                appearance.primaryColor,
              ),
            }}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-60">
                Odaberite lokaciju
              </p>
              <div className="mt-3 space-y-2">
                <div className="rounded-lg border p-3">
                  <p className="font-semibold">Zagreb Centar</p>
                  <p className="text-xs opacity-65">Ilica 1 · Zagreb</p>
                </div>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-sm font-semibold"
                  style={{
                    background: appearance.primaryColor,
                    color: foreground,
                    borderRadius: Math.max(4, appearance.cornerRadius - 4),
                  }}
                >
                  Nastavi
                </button>
              </div>
            </div>
            <div
              className="p-3 text-center"
              style={{
                background: appearance.summaryColor,
                borderRadius: Math.max(4, appearance.cornerRadius - 4),
              }}
            >
              <MapPin className="mx-auto size-5" />
              <p className="mt-2 text-sm font-bold">{businessName}</p>
              <p className="mt-1 text-xs font-medium">Zagreb Centar</p>
              {appearance.showLocationContact && (
                <p className="mt-1 text-[10px] opacity-65">Ilica 1, Zagreb</p>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
