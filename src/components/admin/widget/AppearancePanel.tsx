"use client";

import Link from "next/link";
import { RotateCcw, Undo2 } from "lucide-react";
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
  BOOKING_COLOR_KEYS,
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
 * following "Brend", so changing the brand there moves the booking form with
 * it. `value` always holds the resolved colour (what the preview, the contrast
 * check and the public form read) while `overrides` records which of them the
 * owner actually decided. State and saving live in `BookingWidgetSettings`.
 */
export function AppearancePanel({
  value,
  overrides,
  identityDefaults,
  identityPath,
  onChange,
}: {
  value: Appearance;
  overrides: BookingColorOverrides;
  identityDefaults: Appearance;
  identityPath: string;
  onChange: (value: Appearance, overrides: BookingColorOverrides) => void;
}) {
  const validation = bookingAppearanceSchema.safeParse(value);
  const set = (patch: Partial<Appearance>) =>
    onChange({ ...value, ...patch }, overrides);
  const setColor = (key: BookingColorKey, color: string) =>
    onChange({ ...value, [key]: color }, { ...overrides, [key]: color });
  const inheritColor = (key: BookingColorKey) =>
    onChange(
      { ...value, [key]: identityDefaults[key] },
      { ...overrides, [key]: null },
    );
  const allInherited = Object.fromEntries(
    BOOKING_COLOR_KEYS.map((key) => [key, null]),
  ) as BookingColorOverrides;
  const inheritAllColors = () =>
    onChange(
      {
        ...value,
        ...Object.fromEntries(
          BOOKING_COLOR_KEYS.map((key) => [key, identityDefaults[key]]),
        ),
      },
      allInherited,
    );

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Brzi stilovi</CardTitle>
          <CardDescription>
            Početna točka. Svaku boju možete zatim prilagoditi.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              variant="outline"
              className="active:scale-[0.97]"
              onClick={() =>
                onChange(
                  { ...value, ...preset.value },
                  { ...overrides, ...preset.value },
                )
              }
            >
              {preset.label}
            </Button>
          ))}
          <Button
            type="button"
            variant="ghost"
            className="active:scale-[0.97]"
            onClick={() => onChange(identityDefaults, allInherited)}
          >
            <RotateCcw className="size-4" />
            Zadano iz Brenda
          </Button>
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
              <Undo2 className="size-4" />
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
                set({ fontFamily })
              }
              items={[
                { value: "POPPINS", label: <>Poppins</> },
                { value: "SYSTEM", label: <>Sistemski font</> },
                { value: "SERIF", label: <>Elegantni serif</> },
              ]}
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
                set({ density })
              }
              items={[
                { value: "COMFORTABLE", label: <>Prostrano</> },
                { value: "COMPACT", label: <>Kompaktno</> },
              ]}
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
              className="h-11 w-full accent-primary"
              onChange={(event) =>
                set({ cornerRadius: Number(event.target.value) })
              }
            />
          </div>
          <ToggleField
            label="Prikaži kontakt lokacije"
            checked={value.showLocationContact}
            onCheckedChange={(showLocationContact) =>
              set({ showLocationContact })
            }
          />
          <ToggleField
            label="Prikaži fotografije djelatnika"
            checked={value.showWorkerImages}
            onCheckedChange={(showWorkerImages) => set({ showWorkerImages })}
          />
          <ToggleField
            label="Sjena kartice"
            checked={value.cardShadow}
            onCheckedChange={(cardShadow) => set({ cardShadow })}
          />
        </CardContent>
      </Card>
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
