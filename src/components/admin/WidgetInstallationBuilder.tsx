"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarCheck,
  Check,
  Clipboard,
  ExternalLink,
  Monitor,
  Smartphone,
  X,
} from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { useAdminPath } from "~/lib/admin/useAdminPath";
import { cn } from "~/lib/utils";

type WidgetLocation = { id: string; name: string; slug: string };
type WidgetMode = "embed" | "floating" | "custom";
type WidgetPosition = "bottom-right" | "bottom-left" | "top-right" | "top-left";
type WidgetButtonStyle = "icon-text" | "icon" | "text";
type WidgetOpening = "modal" | "side-panel" | "fullscreen";

const DISPLAY_OPTIONS: Array<{
  value: WidgetMode;
  title: string;
  description: string;
}> = [
  {
    value: "embed",
    title: "Ugradi na stranicu",
    description: "Widget će se prikazati tamo gdje umetnete kod.",
  },
  {
    value: "floating",
    title: "Plutajući gumb",
    description: "Gumb ostaje vidljiv u kutu stranice.",
  },
  {
    value: "custom",
    title: "Vlastiti gumb",
    description:
      "Otvorite rezervaciju klikom na postojeći gumb na web-stranici.",
  },
];

const OPENING_OPTIONS: Array<{ value: WidgetOpening; title: string }> = [
  { value: "modal", title: "Modal" },
  { value: "side-panel", title: "Bočni panel" },
  { value: "fullscreen", title: "Preko cijelog ekrana" },
];

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function readableForeground(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return "#ffffff";
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return (red * 299 + green * 587 + blue * 114) / 1000 > 155
    ? "#111827"
    : "#ffffff";
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Kopiranje nije uspjelo.");
  }
}

export function WidgetInstallationBuilder({
  businessName,
  businessSlug,
  locations,
}: {
  businessName: string;
  businessSlug: string;
  locations: WidgetLocation[];
}) {
  const scopedAdminPath = useAdminPath();
  const [bookingOrigin, setBookingOrigin] = useState("");
  const [widgetMode, setWidgetMode] = useState<WidgetMode>("floating");
  const [lockLocation, setLockLocation] = useState(false);
  const [locationSlug, setLocationSlug] = useState(locations[0]?.slug ?? "");
  const [maxWidth, setMaxWidth] = useState("1220px");
  const [desktopHeight, setDesktopHeight] = useState("720");
  const [widgetTitle, setWidgetTitle] = useState(
    `Online rezervacija — ${businessName}`,
  );
  const [position, setPosition] = useState<WidgetPosition>("bottom-right");
  const [buttonText, setButtonText] = useState("Rezerviraj termin");
  const [buttonStyle, setButtonStyle] =
    useState<WidgetButtonStyle>("icon-text");
  const [buttonColor, setButtonColor] = useState("#18181B");
  const [opening, setOpening] = useState<WidgetOpening>("fullscreen");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => setBookingOrigin(window.location.origin), []);
  useEffect(() => setPreviewOpen(false), [opening, previewMode, widgetMode]);

  const scriptCode = useMemo(() => {
    if (!bookingOrigin || locations.length === 0) return "";
    const attributes = [
      `src="${escapeAttribute(`${bookingOrigin}/booking-widget.js`)}"`,
      `data-business="${escapeAttribute(businessSlug)}"`,
      `data-mode="${widgetMode}"`,
    ];
    if (lockLocation && locationSlug) {
      attributes.push(`data-location="${escapeAttribute(locationSlug)}"`);
    }
    if (widgetMode === "embed") {
      if (maxWidth !== "1220px") {
        attributes.push(`data-max-width="${escapeAttribute(maxWidth)}"`);
      }
      if (desktopHeight !== "720") {
        attributes.push(`data-height="${escapeAttribute(desktopHeight)}"`);
      }
    }
    if (widgetMode === "floating") {
      attributes.push(`data-position="${position}"`);
      attributes.push(
        `data-button-text="${escapeAttribute(buttonText.trim())}"`,
      );
      attributes.push(`data-button-style="${buttonStyle}"`);
      attributes.push(`data-color="${buttonColor}"`);
    }
    if (widgetMode !== "embed") {
      attributes.push(`data-opening="${opening}"`);
    }
    if (widgetTitle.trim()) {
      attributes.push(`data-title="${escapeAttribute(widgetTitle.trim())}"`);
    }
    const script = `<script\n  ${attributes.join("\n  ")}\n></script>`;
    return widgetMode === "custom"
      ? `<!-- Postavite poveznicu postojećeg gumba na #emm-booking. -->\n${script}`
      : script;
  }, [
    bookingOrigin,
    businessSlug,
    buttonColor,
    buttonStyle,
    buttonText,
    desktopHeight,
    locationSlug,
    locations.length,
    lockLocation,
    maxWidth,
    opening,
    position,
    widgetMode,
    widgetTitle,
  ]);

  const previewSource = useMemo(() => {
    if (!bookingOrigin || locations.length === 0) return null;
    const url = new URL(`/embed/${businessSlug}`, bookingOrigin);
    url.searchParams.set("parentOrigin", bookingOrigin);
    if (lockLocation && locationSlug) {
      url.searchParams.set("locationSlug", locationSlug);
    }
    return url.toString();
  }, [
    bookingOrigin,
    businessSlug,
    locationSlug,
    locations.length,
    lockLocation,
  ]);

  const handleCopy = async () => {
    if (!scriptCode) return;
    try {
      await copyText(scriptCode);
      setCopyError(null);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError(
        "Automatsko kopiranje nije uspjelo. Označite kod iznad i kopirajte ga ručno.",
      );
    }
  };

  const floatingPosition = cn(
    position.includes("bottom") ? "bottom-5" : "top-5",
    position.includes("right") ? "right-5" : "left-5",
  );
  const previewRadiusOrigin = position.includes("left")
    ? position.includes("top")
      ? "12% 12%"
      : "12% 88%"
    : position.includes("top")
      ? "88% 12%"
      : "88% 88%";

  return (
    <div className="mx-auto w-full max-w-(--breakpoint-2xl) space-y-7 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-primary">Online rezervacije</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Instalacija booking widgeta
          </h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Odaberite način prikaza i kopirajte gotov kod u WordPress, HTML ili
            drugu web stranicu.
          </p>
        </div>
        <Button variant="outline" render={<Link href={scopedAdminPath("postavke/booking")} />} nativeButton={false}>
          Uredi izgled forme <ExternalLink className="size-4" />
        </Button>
      </div>

      {locations.length === 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold">Nema javne lokacije za rezervacije</p>
            <p className="mt-1 text-sm">
              Prije instalacije omogućite online rezervacije barem za jednu
              aktivnu lokaciju.
            </p>
          </div>
          <Button variant="outline" className="bg-white" render={<Link href={scopedAdminPath("postavke/lokacije")} />} nativeButton={false}>Otvori lokacije</Button>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Postavke prikaza</CardTitle>
              <CardDescription>
                Kod se automatski prilagođava vašem odabiru.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <Label>Prikaz widgeta</Label>
                <RadioGroup
                  value={widgetMode}
                  onValueChange={(value: WidgetMode) => setWidgetMode(value)}
                >
                  {DISPLAY_OPTIONS.map((option) => (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors hover:border-primary/50",
                        widgetMode === option.value &&
                          "border-primary bg-primary/5 ring-1 ring-primary/20",
                      )}
                    >
                      <RadioGroupItem value={option.value} className="mt-1" />
                      <span>
                        <span className="block font-medium">
                          {option.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              </div>

              <div className="flex items-start justify-between gap-4 border-t pt-5">
                <div>
                  <Label htmlFor="widget-lock-location">
                    Koristi samo jednu lokaciju
                  </Label>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Isključeno prikazuje izbor lokacije kada ih ima više.
                  </p>
                </div>
                <Switch
                  id="widget-lock-location"
                  checked={lockLocation}
                  disabled={locations.length === 0}
                  onCheckedChange={setLockLocation}
                />
              </div>

              {lockLocation && (
                <div className="space-y-2">
                  <Label>Lokacija</Label>
                  <Select value={locationSlug} onValueChange={setLocationSlug} items={[...locations.map((location) => ({ value: location.slug, label: <>{location.name}</> }))]}>
                    <SelectTrigger>
                      <SelectValue placeholder="Odaberite lokaciju" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations.map((location) => (
                        <SelectItem key={location.id} value={location.slug}>
                          {location.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {widgetMode === "embed" && (
                <div className="space-y-5 border-t pt-5">
                  <div className="space-y-2">
                    <Label>Širina na računalu</Label>
                    <Select value={maxWidth} onValueChange={setMaxWidth} items={[{ value: "760px", label: <>Uža — 760 px</> }, { value: "980px", label: <>Srednja — 980 px</> }, { value: "1220px", label: <>Široka — 1220 px</> }]}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="760px">Uža — 760 px</SelectItem>
                        <SelectItem value="980px">Srednja — 980 px</SelectItem>
                        <SelectItem value="1220px">Široka — 1220 px</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Početna visina na računalu</Label>
                    <Select
                      value={desktopHeight}
                      onValueChange={setDesktopHeight} items={[{ value: "620", label: <>Kompaktna — 620 px</> }, { value: "720", label: <>Preporučena — 720 px</> }, { value: "900", label: <>Visoka — 900 px</> }]}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="620">Kompaktna — 620 px</SelectItem>
                        <SelectItem value="720">
                          Preporučena — 720 px
                        </SelectItem>
                        <SelectItem value="900">Visoka — 900 px</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Na mobitelu widget koristi cijeli zaslon.
                    </p>
                  </div>
                </div>
              )}

              {widgetMode === "floating" && (
                <div className="space-y-5 border-t pt-5">
                  <div className="space-y-2">
                    <Label>Pozicija</Label>
                    <Select
                      value={position}
                      onValueChange={(value: WidgetPosition) =>
                        setPosition(value)
                      } items={[{ value: "bottom-right", label: <>Dolje desno</> }, { value: "bottom-left", label: <>Dolje lijevo</> }, { value: "top-right", label: <>Gore desno</> }, { value: "top-left", label: <>Gore lijevo</> }]}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bottom-right">
                          Dolje desno
                        </SelectItem>
                        <SelectItem value="bottom-left">
                          Dolje lijevo
                        </SelectItem>
                        <SelectItem value="top-right">Gore desno</SelectItem>
                        <SelectItem value="top-left">Gore lijevo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="widget-button-text">Tekst gumba</Label>
                    <Input
                      id="widget-button-text"
                      value={buttonText}
                      maxLength={80}
                      onChange={(event) => setButtonText(event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Izgled</Label>
                    <Select
                      value={buttonStyle}
                      onValueChange={(value: WidgetButtonStyle) =>
                        setButtonStyle(value)
                      } items={[{ value: "icon-text", label: <>Ikona + tekst</> }, { value: "icon", label: <>Samo ikona</> }, { value: "text", label: <>Samo tekst</> }]}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="icon-text">Ikona + tekst</SelectItem>
                        <SelectItem value="icon">Samo ikona</SelectItem>
                        <SelectItem value="text">Samo tekst</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="widget-color">Boja</Label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={
                          /^#[0-9A-F]{6}$/i.test(buttonColor)
                            ? buttonColor
                            : "#18181B"
                        }
                        onChange={(event) =>
                          setButtonColor(event.target.value.toUpperCase())
                        }
                        className="w-12 shrink-0 cursor-pointer p-1"
                        aria-label="Odaberi boju gumba"
                      />
                      <Input
                        id="widget-color"
                        value={buttonColor}
                        maxLength={7}
                        onChange={(event) => {
                          const value = event.target.value.toUpperCase();
                          if (/^#[0-9A-F]{0,6}$/.test(value))
                            setButtonColor(value);
                        }}
                        onBlur={() => {
                          if (!/^#[0-9A-F]{6}$/.test(buttonColor)) {
                            setButtonColor("#18181B");
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {widgetMode === "custom" && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm leading-relaxed">
                  Na postojećem gumbu postavite poveznicu na{` `}
                  <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs">
                    #emm-booking
                  </code>
                  . Widget će prepoznati klik i otvoriti rezervaciju.
                </div>
              )}

              {widgetMode !== "embed" && (
                <div className="space-y-3 border-t pt-5">
                  <Label>Otvaranje</Label>
                  <RadioGroup
                    value={opening}
                    onValueChange={(value: WidgetOpening) => setOpening(value)}
                  >
                    {OPENING_OPTIONS.map((option) => (
                      <label
                        key={option.value}
                        className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 hover:border-primary/50"
                      >
                        <RadioGroupItem value={option.value} />
                        <span className="text-sm font-medium">
                          {option.title}
                        </span>
                      </label>
                    ))}
                  </RadioGroup>
                  {opening === "fullscreen" && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Krug se širi iz gumba preko cijelog zaslona, a zatim se
                      pojavljuje forma za rezervaciju.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2 border-t pt-5">
                <Label htmlFor="widget-title">Naziv widgeta</Label>
                <Input
                  id="widget-title"
                  value={widgetTitle}
                  maxLength={100}
                  onChange={(event) => setWidgetTitle(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Pomaže čitačima zaslona; posjetitelji ga inače ne vide.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Kod za instalaciju</CardTitle>
              <CardDescription>
                Zalijepite ga u WordPress “Custom HTML” blok ili HTML stranice.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <pre className="max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
                <code>
                  {scriptCode ||
                    (locations.length === 0
                      ? "Najprije omogućite online rezervacije za lokaciju."
                      : "Priprema koda…")}
                </code>
              </pre>
              <Button
                type="button"
                className="w-full"
                disabled={!scriptCode}
                onClick={() => void handleCopy()}
              >
                {copied ? <Check className="size-4" /> : <Clipboard />}
                {copied ? "Kod je kopiran" : "Kopiraj kod"}
              </Button>
              {copyError && <p className="text-xs text-red-600">{copyError}</p>}
              <p className="text-xs leading-relaxed text-muted-foreground">
                Jedan kod radi na WordPressu, običnom HTML-u i stranicama
                izrađenima u drugim sustavima.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="min-w-0 overflow-hidden xl:sticky xl:top-6">
          <CardHeader className="flex-row items-center justify-between gap-4 border-b">
            <div>
              <CardTitle>Pregled uživo</CardTitle>
              <CardDescription>
                {widgetMode === "embed"
                  ? "Ovako će widget izgledati na stranici."
                  : "Kliknite gumb da isprobate otvaranje."}
              </CardDescription>
            </div>
            <div className="flex rounded-lg border bg-muted p-1">
              <Button
                type="button"
                size="sm"
                variant={previewMode === "desktop" ? "secondary" : "ghost"}
                onClick={() => setPreviewMode("desktop")}
                aria-label="Pregled na računalu"
              >
                <Monitor className="size-4" />
                <span className="hidden sm:inline">Računalo</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewMode === "mobile" ? "secondary" : "ghost"}
                onClick={() => setPreviewMode("mobile")}
                aria-label="Pregled na mobitelu"
              >
                <Smartphone className="size-4" />
                <span className="hidden sm:inline">Mobitel</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="bg-muted/40 p-3 sm:p-6">
            <div
              className="relative mx-auto overflow-hidden border bg-background shadow-xs transition-[max-width,height] duration-200"
              style={{
                maxWidth:
                  previewMode === "mobile"
                    ? "390px"
                    : widgetMode === "embed"
                      ? maxWidth
                      : "1100px",
                height:
                  previewMode === "mobile" ? "720px" : `${desktopHeight}px`,
                borderRadius: previewMode === "mobile" ? "24px" : "12px",
              }}
            >
              {previewSource ? (
                widgetMode === "embed" ? (
                  <iframe
                    key={previewSource}
                    src={previewSource}
                    title="Pregled booking widgeta"
                    className="block size-full border-0 bg-transparent"
                    allow="clipboard-write"
                  />
                ) : (
                  <>
                    <div className="absolute inset-0 bg-linear-to-br from-stone-50 to-zinc-100 p-6 sm:p-8">
                      <div className="flex items-center justify-between">
                        <div className="h-5 w-28 rounded bg-zinc-900/85" />
                        <div className="h-3 w-36 rounded bg-zinc-300" />
                      </div>
                      <div className="mx-auto mt-28 max-w-lg text-center sm:mt-36">
                        <div className="mx-auto h-7 w-3/4 rounded bg-zinc-800/80" />
                        <div className="mx-auto mt-4 h-3 w-full rounded bg-zinc-300" />
                        <div className="mx-auto mt-2 h-3 w-4/5 rounded bg-zinc-300" />
                        {widgetMode === "custom" && (
                          <button
                            type="button"
                            className="mx-auto mt-7 rounded-md bg-zinc-900 px-5 py-3 text-sm font-semibold text-white shadow-sm"
                            onClick={() => setPreviewOpen(true)}
                          >
                            Rezerviraj termin
                          </button>
                        )}
                      </div>
                    </div>

                    {widgetMode === "floating" && (
                      <button
                        type="button"
                        className={cn(
                          "absolute z-10 flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold shadow-xl",
                          buttonStyle === "icon" && "size-14 min-h-0 px-0",
                          floatingPosition,
                        )}
                        style={{
                          backgroundColor: buttonColor,
                          color: readableForeground(buttonColor),
                        }}
                        onClick={() => setPreviewOpen(true)}
                        aria-label={buttonText || "Rezerviraj termin"}
                      >
                        {buttonStyle !== "text" && (
                          <CalendarCheck className="size-5" />
                        )}
                        {buttonStyle !== "icon" && (
                          <span>{buttonText || "Rezerviraj termin"}</span>
                        )}
                      </button>
                    )}

                    <div
                      aria-hidden={!previewOpen}
                      className={cn(
                        "absolute inset-0 z-20 flex bg-zinc-950/60 transition-all duration-500 ease-out motion-reduce:transition-none",
                        opening === "modal" &&
                          "items-center justify-center p-5",
                        opening === "side-panel" && "justify-end",
                        opening === "fullscreen" && "p-0",
                        !previewOpen && "pointer-events-none opacity-0",
                      )}
                      style={
                        opening === "fullscreen"
                          ? {
                              backgroundColor:
                                widgetMode === "floating"
                                  ? buttonColor
                                  : "#18181B",
                              clipPath: previewOpen
                                ? `circle(150% at ${widgetMode === "custom" ? "50% 55%" : previewRadiusOrigin})`
                                : `circle(0% at ${widgetMode === "custom" ? "50% 55%" : previewRadiusOrigin})`,
                              opacity: 1,
                            }
                          : undefined
                      }
                      onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                          setPreviewOpen(false);
                        }
                      }}
                    >
                      <div
                        className={cn(
                          "relative overflow-hidden bg-white shadow-2xl transition-all duration-300",
                          opening === "modal" && "h-[90%] w-[92%] rounded-2xl",
                          opening === "side-panel" &&
                            "h-full w-full sm:w-[64%]",
                          opening === "fullscreen" &&
                            "h-full w-full shadow-none delay-500",
                          !previewOpen &&
                            opening === "modal" &&
                            "translate-y-3 scale-[.98] opacity-0",
                          !previewOpen &&
                            opening === "side-panel" &&
                            "translate-x-full",
                          !previewOpen &&
                            opening === "fullscreen" &&
                            "opacity-0",
                        )}
                      >
                        <button
                          type="button"
                          className="absolute right-3 top-3 z-10 flex size-10 items-center justify-center rounded-full border bg-white/95 shadow-md"
                          onClick={() => setPreviewOpen(false)}
                          tabIndex={previewOpen ? 0 : -1}
                          aria-label="Zatvori pregled rezervacije"
                        >
                          <X className="size-5" />
                        </button>
                        <iframe
                          src={previewSource}
                          title="Pregled booking widgeta"
                          className="block size-full border-0 bg-white"
                          allow="clipboard-write"
                          tabIndex={previewOpen ? 0 : -1}
                        />
                      </div>
                    </div>
                  </>
                )
              ) : (
                <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
                  {locations.length === 0
                    ? "Pregled će biti dostupan nakon uključivanja javne lokacije."
                    : "Učitavanje pregleda…"}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
