"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clipboard,
  ExternalLink,
  Monitor,
  Smartphone,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { useAdminPath } from "~/lib/admin/useAdminPath";

type WidgetLocation = {
  id: string;
  name: string;
  slug: string;
};

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return;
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
  const [lockLocation, setLockLocation] = useState(false);
  const [locationSlug, setLocationSlug] = useState(locations[0]?.slug ?? "");
  const [maxWidth, setMaxWidth] = useState("1220px");
  const [desktopHeight, setDesktopHeight] = useState("720");
  const [widgetTitle, setWidgetTitle] = useState(
    `Online rezervacija — ${businessName}`,
  );
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => setBookingOrigin(window.location.origin), []);

  const scriptCode = useMemo(() => {
    if (!bookingOrigin || locations.length === 0) return "";
    const attributes = [
      `src="${escapeAttribute(`${bookingOrigin}/booking-widget.js`)}"`,
      `data-business="${escapeAttribute(businessSlug)}"`,
    ];
    if (lockLocation && locationSlug) {
      attributes.push(`data-location="${escapeAttribute(locationSlug)}"`);
    }
    if (maxWidth !== "1220px") {
      attributes.push(`data-max-width="${escapeAttribute(maxWidth)}"`);
    }
    if (desktopHeight !== "720") {
      attributes.push(`data-height="${escapeAttribute(desktopHeight)}"`);
    }
    if (widgetTitle.trim() && widgetTitle !== "Online rezervacija") {
      attributes.push(`data-title="${escapeAttribute(widgetTitle.trim())}"`);
    }
    return `<script\n  ${attributes.join("\n  ")}\n></script>`;
  }, [
    bookingOrigin,
    businessSlug,
    desktopHeight,
    locationSlug,
    locations.length,
    lockLocation,
    maxWidth,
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

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-primary">Online rezervacije</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Instalacija booking widgeta
          </h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Odaberite kako želite prikazati rezervacije, zatim kopirajte gotov
            kod u WordPress, HTML ili drugu web stranicu.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={scopedAdminPath("postavke/booking")}>
            Uredi izgled forme
            <ExternalLink className="size-4" />
          </Link>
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
          <Button asChild variant="outline" className="bg-white">
            <Link href={scopedAdminPath("lokacije")}>Otvori lokacije</Link>
          </Button>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Postavke prikaza</CardTitle>
              <CardDescription>
                Nisu potrebne tehničke izmjene. Kod se automatski prilagođava
                vašem odabiru.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor="widget-lock-location">
                    Koristi samo jednu lokaciju
                  </Label>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Isključeno prikazuje izbor lokacije kada ih poslovanje ima
                    više.
                  </p>
                </div>
                <Switch
                  id="widget-lock-location"
                  checked={lockLocation}
                  disabled={locations.length === 0}
                  onCheckedChange={setLockLocation}
                  aria-label="Koristi samo jednu lokaciju"
                />
              </div>

              {lockLocation && (
                <div className="space-y-2">
                  <Label>Lokacija</Label>
                  <Select value={locationSlug} onValueChange={setLocationSlug}>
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

              <div className="space-y-2">
                <Label>Širina na računalu</Label>
                <Select value={maxWidth} onValueChange={setMaxWidth}>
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
                <Select value={desktopHeight} onValueChange={setDesktopHeight}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="620">Kompaktna — 620 px</SelectItem>
                    <SelectItem value="720">Preporučena — 720 px</SelectItem>
                    <SelectItem value="900">Visoka — 900 px</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Widget sam prilagođava visinu na računalu. Na mobitelu uvijek
                  koristi cijeli zaslon.
                </p>
              </div>

              <div className="space-y-2">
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
              <pre className="max-h-72 overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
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
              {copyError && (
                <p className="text-xs leading-relaxed text-red-600">
                  {copyError}
                </p>
              )}
              <p className="text-xs leading-relaxed text-muted-foreground">
                Boje i izgled uređuju se jednom u dashboardu i automatski se
                primjenjuju na svim instaliranim widgetima.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-4 border-b">
            <div>
              <CardTitle>Pregled uživo</CardTitle>
              <CardDescription>
                Ovako će widget izgledati na stranici.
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
              className="mx-auto overflow-hidden border bg-background shadow-sm transition-[max-width,height] duration-200"
              style={{
                maxWidth: previewMode === "mobile" ? "390px" : maxWidth,
                height:
                  previewMode === "mobile" ? "720px" : `${desktopHeight}px`,
                borderRadius: previewMode === "mobile" ? "24px" : "12px",
              }}
            >
              {previewSource ? (
                <iframe
                  key={previewSource}
                  src={previewSource}
                  title="Pregled booking widgeta"
                  className="block h-full w-full border-0 bg-transparent"
                  allow="clipboard-write"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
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
