"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  LoaderCircle,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Smartphone,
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
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import type { BrandIdentity } from "~/lib/branding/identity";
import {
  DEFAULT_EMAIL_AUTOMATION,
  MAX_REMINDER_LEAD_MINUTES,
  MIN_REMINDER_LEAD_MINUTES,
  emailAutomationSchema,
  reminderLeadLabel,
  type EmailAutomation,
} from "~/lib/email/automation";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_LAYOUTS,
  EMAIL_LAYOUT_LABELS,
  EMAIL_TEMPLATE_LABELS,
  EMAIL_TEMPLATE_TYPES,
  emailDesignFromBrandIdentity,
  emailTemplateSettingsSchema,
  type EmailDesign,
  type EmailTemplateSettings,
  type EmailTemplateType,
} from "~/lib/email/design";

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
    | "logoWidth"
  >;
  label: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: "headingFontSize", label: "Veličina naslova", min: 18, max: 44, step: 1 },
  { key: "bodyFontSize", label: "Veličina teksta", min: 12, max: 20, step: 1 },
  { key: "contentPadding", label: "Unutarnji razmak", min: 12, max: 56, step: 2 },
  { key: "sectionSpacing", label: "Razmak između sekcija", min: 8, max: 48, step: 2 },
  { key: "cardRadius", label: "Zaobljenje kartice", min: 0, max: 32, step: 1 },
  { key: "buttonRadius", label: "Zaobljenje gumba", min: 0, max: 32, step: 1 },
  { key: "buttonPaddingY", label: "Visina gumba", min: 6, max: 24, step: 1 },
  { key: "borderWidth", label: "Debljina obruba", min: 0, max: 4, step: 1 },
];

export function EmailTemplateEditor({
  initialValue,
  initialAutomation,
  brandIdentity,
  identityHref,
}: {
  initialValue: EmailTemplateSettings;
  initialAutomation: EmailAutomation;
  brandIdentity: BrandIdentity;
  identityHref: string;
}) {
  const [value, setValue] = useState(initialValue);
  const [savedValue, setSavedValue] = useState(initialValue);
  const [automation, setAutomation] = useState(initialAutomation);
  const [savedAutomation, setSavedAutomation] = useState(initialAutomation);
  const [activeType, setActiveType] = useState<EmailTemplateType>(
    "BOOKING_CONFIRMED",
  );
  const [saving, setSaving] = useState(false);
  const hasChanges =
    JSON.stringify(value) !== JSON.stringify(savedValue) ||
    JSON.stringify(automation) !== JSON.stringify(savedAutomation);
  const validation = useMemo(
    () => emailTemplateSettingsSchema.safeParse(value),
    [value],
  );
  const automationValidation = useMemo(
    () => emailAutomationSchema.safeParse(automation),
    [automation],
  );
  const canSave = validation.success && automationValidation.success;

  const design = value.design;
  const options = value.templates[activeType];

  const setDesign = (patch: Partial<EmailDesign>) =>
    setValue({ ...value, design: { ...value.design, ...patch } });

  const setOptions = (patch: Partial<EmailTemplateSettings["templates"][EmailTemplateType]>) =>
    setValue({
      ...value,
      templates: {
        ...value.templates,
        [activeType]: { ...value.templates[activeType], ...patch },
      },
    });

  const save = async () => {
    if (!validation.success || !automationValidation.success) {
      toast.error(
        validation.error?.issues[0]?.message ??
          automationValidation.error?.issues[0]?.message ??
          "Provjerite postavke.",
      );
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/email-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validation.data,
          automation: automationValidation.data,
        }),
      });
      const body = (await response.json()) as EmailTemplateSettings & {
        automation: EmailAutomation;
        error?: string;
      };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje predložaka nije uspjelo.");
      setValue({ design: body.design, templates: body.templates });
      setSavedValue({ design: body.design, templates: body.templates });
      setAutomation(body.automation);
      setSavedAutomation(body.automation);
      toast.success("E-mail predlošci su spremljeni.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-7 pb-24">
      <div>
        <p className="text-sm font-medium text-primary">Postavke poslovanja</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          E-mail predlošci
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Četiri poruke koje klijenti dobivaju o svojim terminima. Raspored
          birate gotovim predloškom, a boje, tipografiju i razmake podešavate
          jednom za sve poruke. Zadane vrijednosti dolaze iz{" "}
          <Link href={identityHref} className="font-medium text-primary underline">
            Identiteta
          </Link>
          .
        </p>
      </div>

      <Tabs
        value={activeType}
        onValueChange={(next) => setActiveType(next as EmailTemplateType)}
      >
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
          {EMAIL_TEMPLATE_TYPES.map((type) => (
            <TabsTrigger key={type} value={type} className="text-sm">
              {EMAIL_TEMPLATE_LABELS[type].name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(420px,0.95fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {EMAIL_TEMPLATE_LABELS[activeType].name}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {EMAIL_TEMPLATE_LABELS[activeType].description}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                  Raspored
                </Label>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {EMAIL_LAYOUTS.map((layout) => {
                    const active = options.layout === layout;
                    return (
                      <button
                        key={layout}
                        type="button"
                        onClick={() => setOptions({ layout })}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                            : "hover:border-primary/40"
                        }`}
                      >
                        <span className="flex items-center justify-between text-sm font-semibold">
                          {EMAIL_LAYOUT_LABELS[layout].name}
                          {active ? (
                            <Check className="size-4 text-primary" />
                          ) : null}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                          {EMAIL_LAYOUT_LABELS[layout].description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
                <span>
                  <span className="block text-sm font-medium">
                    Poveznica na Google Kalendar
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {activeType === "BOOKING_CANCELLED"
                      ? "Umjesto poveznice prikazuje se podsjetnik da termin uklone iz kalendara."
                      : "Prikazuje gumb kojim klijent dodaje termin u svoj kalendar."}
                  </span>
                </span>
                <Switch
                  checked={options.includeCalendarLink}
                  onCheckedChange={(includeCalendarLink) =>
                    setOptions({ includeCalendarLink })
                  }
                />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Automatske poruke</CardTitle>
              <p className="text-sm text-muted-foreground">
                Što sustav šalje sam. Poruka o promjeni termina namjerno nije
                automatska — šalje se samo radnjom „Obavijesti klijenta“.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <ToggleRow
                title="Potvrda nakon rezervacije"
                description="Klijent odmah dobiva potvrdu termina."
                checked={automation.sendBookingConfirmed}
                onCheckedChange={(sendBookingConfirmed) =>
                  setAutomation({ ...automation, sendBookingConfirmed })
                }
              />
              <ToggleRow
                title="Podsjetnik prije termina"
                description={`Šalje se ${reminderLeadLabel(automation.reminderLeadMinutes)} dolaska.`}
                checked={automation.sendBookingReminder}
                onCheckedChange={(sendBookingReminder) =>
                  setAutomation({ ...automation, sendBookingReminder })
                }
              />
              {automation.sendBookingReminder && (
                <div className="grid gap-4 rounded-xl border p-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <SliderField
                    label="Koliko prije termina"
                    unit=" min"
                    min={MIN_REMINDER_LEAD_MINUTES}
                    max={12 * 60}
                    step={15}
                    value={Math.min(automation.reminderLeadMinutes, 12 * 60)}
                    onChange={(reminderLeadMinutes) =>
                      setAutomation({ ...automation, reminderLeadMinutes })
                    }
                  />
                  <div className="space-y-2">
                    <Label htmlFor="reminder-lead">Minuta</Label>
                    <Input
                      id="reminder-lead"
                      type="number"
                      className="w-28"
                      min={MIN_REMINDER_LEAD_MINUTES}
                      max={MAX_REMINDER_LEAD_MINUTES}
                      value={automation.reminderLeadMinutes}
                      onChange={(event) =>
                        setAutomation({
                          ...automation,
                          reminderLeadMinutes: Number(event.target.value),
                        })
                      }
                    />
                  </div>
                </div>
              )}
              <ToggleRow
                title="Obavijest o otkazivanju je unaprijed označena"
                description="Kvačica „Obavijesti klijenta“ u dijalogu otkazivanja počinje uključena."
                checked={automation.notifyOnCancelByDefault}
                onCheckedChange={(notifyOnCancelByDefault) =>
                  setAutomation({ ...automation, notifyOnCancelByDefault })
                }
              />

              <div className="rounded-xl border border-dashed p-3">
                <p className="text-sm font-medium">Lista čekanja</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Poruka o oslobođenom terminu uvijek se šalje — bez nje lista
                  čekanja ne radi. Ovo su poruke oko nje. Kada i kome se javlja
                  podešava se u postavkama lokacije.
                </p>
                <div className="mt-3 space-y-4">
                  <ToggleRow
                    title="Potvrda prijave na listu čekanja"
                    description="Klijent dobiva potvrdu što je zatražio i poveznicu kojom se može odjaviti."
                    checked={automation.sendWaitlistJoined}
                    onCheckedChange={(sendWaitlistJoined) =>
                      setAutomation({ ...automation, sendWaitlistJoined })
                    }
                  />
                  <ToggleRow
                    title="Obavijest o zatvaranju prijave"
                    description="Kada traženo razdoblje istekne ili salon ukloni prijavu, klijent to sazna umjesto da čeka uzalud."
                    checked={automation.sendWaitlistClosed}
                    onCheckedChange={(sendWaitlistClosed) =>
                      setAutomation({ ...automation, sendWaitlistClosed })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Logotip</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <label className="flex items-center justify-between gap-4 rounded-xl border p-3 text-sm font-medium">
                  Prikaži logotip
                  <Switch
                    checked={design.showLogo}
                    onCheckedChange={(showLogo) => setDesign({ showLogo })}
                  />
                </label>
              </div>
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
                Vrati na identitet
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
              <CardTitle className="text-lg">Tipografija, razmaci i oblici</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label>Font</Label>
                <Select
                  value={design.fontFamily}
                  onValueChange={(fontFamily: EmailDesign["fontFamily"]) =>
                    setDesign({ fontFamily })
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
                onChange={(event) =>
                  setDesign({ footerNote: event.target.value })
                }
              />
              <p className="text-xs text-muted-foreground">
                Prikazuje se u podnožju svih poruka, ispod kontakt podataka.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <EmailPreview type={activeType} settings={value} />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-[1400px] items-center justify-end gap-3">
          {!canSave && (
            <p className="mr-auto text-sm text-destructive">
              {validation.error?.issues[0]?.message ??
                automationValidation.error?.issues[0]?.message ??
                "Provjerite unesene vrijednosti."}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => {
              setValue(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
              setAutomation(DEFAULT_EMAIL_AUTOMATION);
            }}
          >
            <RotateCcw className="mr-2 size-4" />
            Sloth zadano
          </Button>
          <Button
            type="button"
            disabled={!hasChanges || saving || !canSave}
            onClick={() => void save()}
          >
            {saving ? (
              <LoaderCircle className="mr-2 size-4 animate-spin" />
            ) : hasChanges ? (
              <Save className="mr-2 size-4" />
            ) : (
              <Check className="mr-2 size-4" />
            )}
            {hasChanges ? "Spremi predloške" : "Spremljeno"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onCheckedChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl border p-3">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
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

function SliderField({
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

function EmailPreview({
  type,
  settings,
}: {
  type: EmailTemplateType;
  settings: EmailTemplateSettings;
}) {
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [device, setDevice] = useState<"DESKTOP" | "MOBILE">("DESKTOP");
  const requestId = useRef(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const parsed = emailTemplateSettingsSchema.safeParse(settings);
      if (!parsed.success) return;
      const id = ++requestId.current;
      setLoading(true);
      try {
        const response = await fetch(
          "/api/admin/settings/email-templates/preview",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type, settings: parsed.data }),
            signal,
          },
        );
        if (!response.ok) return;
        const body = (await response.json()) as { subject: string; html: string };
        if (id === requestId.current) setPreview(body);
      } catch {
        // Aborted or offline: keep the previous preview on screen.
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [settings, type],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void load(controller.signal), 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg">Pregled uživo</CardTitle>
        <div className="flex items-center gap-1 rounded-lg border p-0.5">
          <Button
            type="button"
            variant={device === "DESKTOP" ? "secondary" : "ghost"}
            size="icon"
            className="size-8"
            aria-label="Prikaz na računalu"
            onClick={() => setDevice("DESKTOP")}
          >
            <Monitor className="size-4" />
          </Button>
          <Button
            type="button"
            variant={device === "MOBILE" ? "secondary" : "ghost"}
            size="icon"
            className="size-8"
            aria-label="Prikaz na mobitelu"
            onClick={() => setDevice("MOBILE")}
          >
            <Smartphone className="size-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg border bg-muted/40 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Predmet
          </p>
          <p className="truncate text-sm font-medium">
            {preview?.subject ?? "…"}
          </p>
        </div>
        <div className="relative flex justify-center overflow-hidden rounded-xl border bg-muted/30">
          {loading && (
            <span className="absolute right-3 top-3 z-10 rounded-full bg-background/90 p-1.5 shadow-sm">
              <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
            </span>
          )}
          <iframe
            title="Pregled e-mail poruke"
            sandbox=""
            srcDoc={preview?.html ?? ""}
            className="h-[720px] border-0 bg-white transition-[width]"
            style={{ width: device === "MOBILE" ? "390px" : "100%" }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
