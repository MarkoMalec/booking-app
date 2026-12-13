"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  LoaderCircle,
  MapPin,
  RotateCcw,
  Save,
  Undo2,
} from "lucide-react";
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
  BOOKING_COLOR_KEYS,
  hexToHslChannels,
  readableForeground,
  type BookingColorKey,
  type BookingColorOverrides,
} from "~/lib/public-booking/appearance";
import { normalizeHexColor } from "~/lib/colors";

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

/**
 * Colours are saved as overrides: a field the owner has not touched keeps
 * following "Identitet", so changing the brand there moves the booking form
 * with it. `value` always holds the resolved colour — it is what the preview,
 * the contrast check and the public form all read — while `overrides` records
 * which of them the owner actually decided.
 */
export function BookingAppearanceForm({
  businessName,
  initialValue,
  initialOverrides,
  identityDefaults,
  identityPath,
}: {
  businessName: string;
  initialValue: Appearance;
  initialOverrides: BookingColorOverrides;
  identityDefaults: Appearance;
  identityPath: string;
}) {
  const [value, setValue] = useState(initialValue);
  const [overrides, setOverrides] =
    useState<BookingColorOverrides>(initialOverrides);
  const [saving, setSaving] = useState(false);
  const [savedValue, setSavedValue] = useState(initialValue);
  const [savedOverrides, setSavedOverrides] = useState(initialOverrides);
  const hasChanges =
    JSON.stringify(value) !== JSON.stringify(savedValue) ||
    JSON.stringify(overrides) !== JSON.stringify(savedOverrides);
  const validation = useMemo(
    () => bookingAppearanceSchema.safeParse(value),
    [value],
  );

  const setColor = (key: BookingColorKey, color: string) => {
    setValue((current) => ({ ...current, [key]: color }));
    setOverrides((current) => ({ ...current, [key]: color }));
  };
  const inheritColor = (key: BookingColorKey) => {
    setValue((current) => ({ ...current, [key]: identityDefaults[key] }));
    setOverrides((current) => ({ ...current, [key]: null }));
  };
  const inheritAllColors = () => {
    setValue((current) => ({
      ...current,
      ...Object.fromEntries(
        BOOKING_COLOR_KEYS.map((key) => [key, identityDefaults[key]]),
      ),
    }));
    setOverrides(
      Object.fromEntries(
        BOOKING_COLOR_KEYS.map((key) => [key, null]),
      ) as BookingColorOverrides,
    );
  };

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
        body: JSON.stringify({ ...validation.data, ...overrides }),
      });
      const body = (await response.json()) as {
        appearance?: Appearance;
        overrides?: BookingColorOverrides;
        error?: string;
      };
      if (!response.ok || !body.appearance || !body.overrides)
        throw new Error(body.error ?? "Spremanje izgleda nije uspjelo.");
      setValue(body.appearance);
      setSavedValue(body.appearance);
      setOverrides(body.overrides);
      setSavedOverrides(body.overrides);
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
    <div className="mx-auto w-full max-w-(--breakpoint-2xl) space-y-7 pb-24">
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
                  onClick={() => {
                    setValue({ ...value, ...preset.value });
                    setOverrides({ ...overrides, ...preset.value });
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg">Boje</CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={BOOKING_COLOR_KEYS.every(
                    (key) => overrides[key] === null,
                  )}
                  onClick={inheritAllColors}
                >
                  <Undo2 className="mr-2 size-4" />
                  Preuzmi sve iz Brenda
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Boje bez vlastite postavke prate{" "}
                <Link
                  href={identityPath}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Brend
                </Link>
                . Čim promijenite pojedinu boju, ona nadjačava Brend.
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {COLOR_FIELDS.map((field) => (
                <ColorField
                  key={field.key}
                  label={field.label}
                  value={value[field.key]}
                  inherited={overrides[field.key] === null}
                  onChange={(color) => setColor(field.key, color)}
                  onInherit={() => inheritColor(field.key)}
                />
              ))}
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
                  } items={[{ value: "POPPINS", label: <>Poppins</> }, { value: "SYSTEM", label: <>Sistemski font</> }, { value: "SERIF", label: <>Elegantni serif</> }]}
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
                  } items={[{ value: "COMFORTABLE", label: <>Prostrano</> }, { value: "COMPACT", label: <>Kompaktno</> }]}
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

      <div className="fixed inset-x-0 bottom-(--island-space) z-40 border-t bg-background/95 p-3 backdrop-blur-sm supports-backdrop-filter:bg-background/80">
        <div className="mx-auto flex max-w-(--breakpoint-2xl) items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => {
              // The default *is* the identity now, layout options included.
              setValue(identityDefaults);
              setOverrides(
                Object.fromEntries(
                  BOOKING_COLOR_KEYS.map((key) => [key, null]),
                ) as BookingColorOverrides,
              );
            }}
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

const COLOR_FIELDS: { key: BookingColorKey; label: string }[] = [
  { key: "primaryColor", label: "Glavna boja" },
  { key: "surfaceColor", label: "Pozadina forme" },
  { key: "borderColor", label: "Obrubi i polja" },
  { key: "summaryColor", label: "Sažetak rezervacije" },
  { key: "textColor", label: "Tekst" },
];

function ColorField({
  label,
  value,
  inherited,
  onChange,
  onInherit,
}: {
  label: string;
  value: string;
  inherited: boolean;
  onChange: (value: string) => void;
  onInherit: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Label>{label}</Label>
        {inherited ? (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Iz Brenda
          </span>
        ) : (
          <button
            type="button"
            className="text-[11px] font-medium text-primary underline underline-offset-2"
            onClick={onInherit}
          >
            Vrati na Brend
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label={`${label} birač`}
          type="color"
          value={normalizeHexColor(value)}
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
