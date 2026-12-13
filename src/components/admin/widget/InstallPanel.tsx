"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CircleCheck,
  CircleDashed,
  Clipboard,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import type { WidgetConfig } from "~/lib/public-booking/widgetConfig";
import { cn } from "~/lib/utils";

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

const ATTRIBUTES = [
  ["data-key", "povezuje kod s vašim poslovanjem"],
  [
    'data-no-optimize="1"',
    "WordPress dodaci za brzinu ne smiju mijenjati skriptu",
  ],
  ['data-no-defer="1"', "skripta se ne odgađa pa se gumb pojavi odmah"],
  ['data-cfasync="false"', "Cloudflare Rocket Loader preskače skriptu"],
] as const;

function steps(mode: WidgetConfig["mode"]) {
  const where =
    mode === "embed"
      ? "Zalijepite kod točno na mjesto gdje želite formu, npr. u WordPress blok „Prilagođeni HTML”."
      : "Zalijepite kod jednom, prije oznake </body> ili u zaglavlje stranice. U WordPressu to radi dodatak poput WPCode (Header & Footer).";
  return [
    where,
    ...(mode === "custom"
      ? [
          "Na svom gumbu ili poveznici postavite adresu #emm-booking (ili atribut data-emm-booking-open).",
        ]
      : []),
    ...(mode === "embed"
      ? []
      : [
          "Koristite Google Tag Manager? Dodajte oznaku „Prilagođeni HTML” s kodom na sve stranice.",
        ]),
    "Otvorite svoju stranicu i provjerite status iznad.",
  ];
}

export function InstallPanel({
  snippet,
  mode,
  seen,
  hasLocations,
  unsaved,
}: {
  snippet: string;
  mode: WidgetConfig["mode"];
  seen: { at: string; host: string } | null;
  hasLocations: boolean;
  /** Unsaved changes in the other tabs: they reach the website only once saved. */
  unsaved: boolean;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const copy = async () => {
    try {
      await copyText(snippet);
      setCopyError(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
    }
  };

  const StatusIcon = seen ? CircleCheck : CircleDashed;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
        <StatusIcon
          className={cn(
            "size-6 shrink-0 self-start",
            seen ? "text-chart-2" : "text-muted-foreground",
          )}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {seen ? "Widget radi na vašoj stranici" : "Widget još nije viđen"}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {seen
              ? `${seen.host} · zadnje učitavanje ${seen.at}`
              : "Pojavit će se ovdje nakon prvog učitavanja na vašoj web stranici."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={refreshing}
          className="active:scale-[0.97]"
          onClick={() => startRefresh(() => router.refresh())}
        >
          {refreshing ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Provjeri
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Kod za vašu stranicu</CardTitle>
          <CardDescription>
            Jedan redak za WordPress, Wix, Webflow ili HTML. Sve postavke dolaze
            iz ove stranice: nakon spremanja promjene se same pojave na webu,
            kod ne morate ponovno kopirati.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {unsaved && (
            <p className="rounded-xl bg-muted p-3 text-sm">
              Imate nespremljene promjene. Spremite ih da bi se pojavile na
              stranici.
            </p>
          )}
          {hasLocations ? (
            <>
              <pre className="overflow-x-auto rounded-xl border bg-muted p-4 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                <code>{snippet}</code>
              </pre>
              <Button
                type="button"
                className="w-full active:scale-[0.97] sm:w-auto"
                onClick={() => void copy()}
              >
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <Clipboard className="size-4" />
                )}
                {copied ? "Kopirano" : "Kopiraj kod"}
              </Button>
              {copyError && (
                <p className="text-sm text-destructive">
                  Kopiranje nije uspjelo. Označite kod i kopirajte ga ručno.
                </p>
              )}
              <ul className="grid gap-2 text-sm text-muted-foreground">
                {ATTRIBUTES.map(([name, meaning]) => (
                  <li key={name}>
                    <code className="font-mono text-xs text-foreground">
                      {name}
                    </code>{" "}
                    — {meaning}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Kod će biti dostupan kada barem jedna aktivna lokacija prima
              online rezervacije.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Postavljanje</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-muted-foreground marker:text-foreground">
            {steps(mode).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
