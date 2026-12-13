"use client";

import Link from "next/link";
import { Palette } from "lucide-react";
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
import type { BrandIdentity } from "~/lib/branding/identity";
import {
  emailDesignFromBrandIdentity,
  type EmailDesign,
} from "~/lib/email/design";
import { useEmailSettings } from "./context";

type ColorFieldKey = Extract<
  keyof EmailDesign,
  | "pageBackground"
  | "cardBackground"
  | "headerBackground"
  | "headerTextColor"
  | "headingColor"
  | "bodyTextColor"
  | "mutedTextColor"
  | "accentColor"
  | "borderColor"
  | "panelBackground"
  | "buttonBackground"
  | "buttonTextColor"
>;

const COLOR_GROUPS: Array<{
  title: string;
  fields: Array<{ key: ColorFieldKey; label: string }>;
}> = [
  {
    title: "Poruka",
    fields: [
      { key: "pageBackground", label: "Pozadina poruke" },
      { key: "cardBackground", label: "Pozadina kartice" },
      { key: "panelBackground", label: "Pozadina panela" },
      { key: "borderColor", label: "Obrubi i linije" },
    ],
  },
  {
    title: "Zaglavlje",
    fields: [
      { key: "headerBackground", label: "Pozadina zaglavlja" },
      { key: "headerTextColor", label: "Tekst zaglavlja" },
      { key: "accentColor", label: "Naglasak" },
    ],
  },
  {
    title: "Tekst",
    fields: [
      { key: "headingColor", label: "Naslovi" },
      { key: "bodyTextColor", label: "Tekst" },
      { key: "mutedTextColor", label: "Sporedni tekst" },
    ],
  },
  {
    title: "Gumb",
    fields: [
      { key: "buttonBackground", label: "Pozadina gumba" },
      { key: "buttonTextColor", label: "Tekst gumba" },
    ],
  },
];

const SLIDERS: Array<{
  key: Extract<
    keyof EmailDesign,
    | "headingFontSize"
    | "bodyFontSize"
    | "contentPadding"
    | "sectionSpacing"
    | "cardRadius"
    | "buttonRadius"
    | "buttonPaddingY"
    | "borderWidth"
  >;
  label: string;
  min: number;
  max: number;
  step: number;
}> = [
  {
    key: "headingFontSize",
    label: "Veličina naslova",
    min: 18,
    max: 44,
    step: 1,
  },
  { key: "bodyFontSize", label: "Veličina teksta", min: 12, max: 20, step: 1 },
  {
    key: "contentPadding",
    label: "Unutarnji razmak",
    min: 12,
    max: 56,
    step: 2,
  },
  {
    key: "sectionSpacing",
    label: "Razmak između sekcija",
    min: 8,
    max: 48,
    step: 2,
  },
  { key: "cardRadius", label: "Zaobljenje kartice", min: 0, max: 32, step: 1 },
  { key: "buttonRadius", label: "Zaobljenje gumba", min: 0, max: 32, step: 1 },
  { key: "buttonPaddingY", label: "Visina gumba", min: 6, max: 24, step: 1 },
  { key: "borderWidth", label: "Debljina obruba", min: 0, max: 4, step: 1 },
];

export function AppearancePanel({
  brandIdentity,
  identityHref,
}: {
  brandIdentity: BrandIdentity;
  identityHref: string;
}) {
  const { value, setDesign, setValue } = useEmailSettings();
  const design = value.design;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Logotip</CardTitle>
          <p className="text-sm text-muted-foreground">
            Zadana vrijednost dolazi iz{" "}
            <Link
              href={identityHref}
              className="font-medium text-primary underline"
            >
              Brenda
            </Link>
            .
          </p>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-4 rounded-xl border p-3 text-sm font-medium sm:col-span-2">
            Prikaži logotip
            <Switch
              checked={design.showLogo}
              onCheckedChange={(showLogo) => setDesign({ showLogo })}
            />
          </label>
          <div className="space-y-2">
            <Label htmlFor="email-logo">Poveznica do logotipa</Label>
            <Input
              id="email-logo"
              value={design.logoUrl}
              placeholder={brandIdentity.logoUrl || "https://…/logo.png"}
              spellCheck={false}
              disabled={!design.showLogo}
              onChange={(event) =>
                setDesign({ logoUrl: event.target.value.trim() })
              }
            />
          </div>
          <SliderField
            label="Širina logotipa"
            unit="px"
            min={40}
            max={260}
            step={2}
            disabled={!design.showLogo}
            value={design.logoWidth}
            onChange={(logoWidth) => setDesign({ logoWidth })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <CardTitle className="text-lg">Boje</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setValue({
                ...value,
                design: {
                  ...emailDesignFromBrandIdentity(brandIdentity),
                  // Keep the owner's own spacing and type choices.
                  headingFontSize: design.headingFontSize,
                  bodyFontSize: design.bodyFontSize,
                  contentPadding: design.contentPadding,
                  sectionSpacing: design.sectionSpacing,
                  cardRadius: design.cardRadius,
                  buttonRadius: design.buttonRadius,
                  buttonPaddingY: design.buttonPaddingY,
                  borderWidth: design.borderWidth,
                  showLogo: design.showLogo,
                  logoWidth: design.logoWidth,
                  footerNote: design.footerNote,
                },
              })
            }
          >
            <Palette className="mr-2 size-4" />
            Vrati na Brend
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {COLOR_GROUPS.map((group) => (
            <div key={group.title} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group.title}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {group.fields.map((field) => (
                  <ColorField
                    key={field.key}
                    label={field.label}
                    value={design[field.key]}
                    palette={brandIdentity}
                    onChange={(color) => setDesign({ [field.key]: color })}
                  />
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Tipografija, razmaci i oblici
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>Font</Label>
            <Select
              value={design.fontFamily}
              onValueChange={(fontFamily: EmailDesign["fontFamily"]) =>
                setDesign({ fontFamily })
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
          {SLIDERS.map((slider) => (
            <SliderField
              key={slider.key}
              label={slider.label}
              unit="px"
              min={slider.min}
              max={slider.max}
              step={slider.step}
              value={design[slider.key]}
              onChange={(next) => setDesign({ [slider.key]: next })}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Podnožje</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="email-footer">Dodatna napomena</Label>
          <Input
            id="email-footer"
            value={design.footerNote}
            maxLength={200}
            placeholder="npr. Otkazivanje je moguće najkasnije 24 sata prije termina."
            onChange={(event) => setDesign({ footerNote: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            Prikazuje se u podnožju svih poruka, ispod kontakt podataka.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function ColorField({
  label,
  value,
  palette,
  onChange,
}: {
  label: string;
  value: string;
  palette: BrandIdentity;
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
      <div className="flex flex-wrap gap-1">
        {palette.colors.map((color) => (
          <button
            key={color.id}
            type="button"
            title={`${color.label} · ${color.value}`}
            aria-label={`Primijeni ${color.label}`}
            onClick={() => onChange(color.value)}
            className={`size-5 rounded-full border transition hover:scale-110 ${
              value === color.value ? "ring-2 ring-primary ring-offset-1" : ""
            }`}
            style={{ background: color.value }}
          />
        ))}
      </div>
    </div>
  );
}

export function SliderField({
  label,
  unit,
  min,
  max,
  step,
  value,
  disabled,
  onChange,
}: {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const id = `slider-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-sm text-muted-foreground">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        className="w-full accent-primary disabled:opacity-40"
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}
