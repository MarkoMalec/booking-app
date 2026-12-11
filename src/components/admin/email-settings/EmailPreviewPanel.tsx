"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Monitor, Smartphone } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import {
  EMAIL_TEMPLATE_LABELS,
  emailTemplateSettingsSchema,
} from "~/lib/email/design";
import { useEmailSettings } from "./context";

/**
 * Live rendering of the message being edited.
 *
 * It is mounted by the `@preview` slot rather than by a page, so navigating
 * between "Predlošci" and "Izgled" leaves the iframe exactly where it was —
 * no reload, no flash, no scroll jump while you nudge a colour.
 */
export function EmailPreviewPanel() {
  const { value, activeType } = useEmailSettings();
  const [preview, setPreview] = useState<{
    subject: string;
    html: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [device, setDevice] = useState<"DESKTOP" | "MOBILE">("DESKTOP");
  const requestId = useRef(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const parsed = emailTemplateSettingsSchema.safeParse(value);
      if (!parsed.success) return;
      const id = ++requestId.current;
      setLoading(true);
      try {
        const response = await fetch(
          "/api/admin/settings/email-templates/preview",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: activeType, settings: parsed.data }),
            signal,
          },
        );
        if (!response.ok) return;
        const body = (await response.json()) as {
          subject: string;
          html: string;
        };
        if (id === requestId.current) setPreview(body);
      } catch {
        // Aborted or offline: keep the previous preview on screen.
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [value, activeType],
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
    <Card className="overflow-hidden xl:sticky xl:top-4">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-lg">Pregled uživo</CardTitle>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {EMAIL_TEMPLATE_LABELS[activeType].name}
          </p>
        </div>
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
            className="h-[680px] border-0 bg-white transition-[width]"
            style={{ width: device === "MOBILE" ? "390px" : "100%" }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
