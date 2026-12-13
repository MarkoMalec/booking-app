"use client";

import { useEffect, useRef, useState } from "react";
import { Monitor, MousePointerClick, Smartphone, Tablet } from "lucide-react";
import { Button } from "~/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import type { PublicBookingAppearanceDto } from "~/lib/public-booking/contracts";
import type { WidgetConfig } from "~/lib/public-booking/widgetConfig";

/** Real screen widths, so the loader's breakpoints behave as on a website. */
const DEVICES = {
  desktop: { width: 1280, height: 800, label: "Računalo", icon: Monitor },
  tablet: { width: 768, height: 1024, label: "Tablet", icon: Tablet },
  mobile: { width: 390, height: 844, label: "Mobitel", icon: Smartphone },
} as const;
type Device = keyof typeof DEVICES;

type MountHandle = { open: () => void; destroy: () => void };
type PreviewWindow = Window & {
  EmmBookingWidget?: {
    mount: (options: Record<string, unknown>) => MountHandle;
  };
};

/**
 * A stand-in website (`public/widget-preview.html`) running the real
 * `booking-widget.js` with the unsaved settings. Rendered at a real device
 * width and scaled down to fit, so positions per screen size are exact.
 * Unsaved "Izgled forme" colours are posted into the booking form inside.
 */
export function WidgetSitePreview({
  businessSlug,
  businessName,
  config,
  color,
  appearance,
  defaultDevice,
}: {
  businessSlug: string;
  businessName: string;
  config: WidgetConfig;
  /** The button colour as visitors will see it. */
  color: string;
  appearance: PublicBookingAppearanceDto;
  defaultDevice: Device;
}) {
  // Null follows the dashboard's own screen until the owner picks one.
  const [chosen, setDevice] = useState<Device | null>(null);
  const device = chosen ?? defaultDevice;
  const [loaded, setLoaded] = useState(0);
  const [box, setBox] = useState({ width: 0, maxHeight: 0 });
  const frame = useRef<HTMLIFrameElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const handle = useRef<MountHandle | null>(null);
  const formWindow = useRef<MessageEventSource | null>(null);
  const latestAppearance = useRef(appearance);

  // The space the scaled screen may use: the column's width, and most of the
  // window's height (less when the preview sits above the settings).
  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    const measure = () => {
      const docked = window.matchMedia("(min-width: 1280px)").matches;
      setBox({
        width: element.clientWidth,
        maxHeight: Math.max(
          320,
          docked ? window.innerHeight - 220 : window.innerHeight * 0.62,
        ),
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Remount the widget whenever its settings change (briefly debounced: each
  // mount reloads the booking form).
  const options = JSON.stringify({ config, color, businessSlug, businessName });
  useEffect(() => {
    const win = frame.current?.contentWindow as PreviewWindow | null;
    if (!loaded || !win?.EmmBookingWidget) return;
    const timer = window.setTimeout(() => {
      const doc = win.document;
      doc.body.dataset.mode = config.mode;
      const name = doc.getElementById("site-name");
      if (name) name.textContent = businessName;
      handle.current?.destroy();
      formWindow.current = null;
      try {
        handle.current = win.EmmBookingWidget!.mount({
          business: businessSlug,
          location: config.locationSlug ?? undefined,
          mode: config.mode,
          position: config.position,
          buttonText: config.buttonText.trim() || "Rezerviraj termin",
          buttonStyle: config.buttonStyle,
          color,
          opening: config.opening,
          height: config.height,
          maxWidth: `${config.maxWidth}px`,
          title: `Online rezervacija — ${businessName}`,
          target: doc.getElementById("booking-slot"),
          bookingUrl: window.location.origin,
        });
      } catch {
        handle.current = null;
      }
    }, 250);
    return () => window.clearTimeout(timer);
    // `options` stands for every value the mount reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, options]);

  // The form inside says hello once it runs; it then gets the draft colours.
  useEffect(() => {
    const receive = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || !event.source) return;
      if ((event.data as { type?: unknown })?.type !== "booking:preview-hello")
        return;
      formWindow.current = event.source;
      post(event.source, latestAppearance.current);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    latestAppearance.current = appearance;
    if (formWindow.current) post(formWindow.current, appearance);
  }, [appearance]);

  const screen = DEVICES[device];
  const scale = box.width
    ? Math.min(1, box.width / screen.width, box.maxHeight / screen.height)
    : 0;

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <ToggleGroup
          variant="segmented"
          value={[device]}
          onValueChange={([next]) => next && setDevice(next as Device)}
          aria-label="Veličina zaslona"
        >
          {(Object.keys(DEVICES) as Device[]).map((key) => {
            const Icon = DEVICES[key].icon;
            return (
              <ToggleGroupItem
                key={key}
                value={key}
                aria-label={DEVICES[key].label}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="max-sm:hidden">{DEVICES[key].label}</span>
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">
            {screen.width} px
          </span>
          {config.mode !== "embed" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="active:scale-[0.97]"
              onClick={() => handle.current?.open()}
            >
              <MousePointerClick className="size-4" />
              Otvori formu
            </Button>
          )}
        </div>
      </div>
      <div className="bg-muted/50 p-3 sm:p-5">
        <div ref={wrapper}>
          <div
            className="mx-auto overflow-hidden rounded-xl border bg-background shadow-sm transition-[width,height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{
              width: screen.width * scale,
              height: screen.height * scale,
            }}
          >
            <iframe
              ref={frame}
              src="/widget-preview.html"
              title="Pregled widgeta na web stranici"
              // `max-w-none!`: globals.css caps dashboard iframes at 100%, which
              // squeezed the 1280 px site to the column before scaling.
              className="max-w-none! origin-top-left border-0"
              style={{
                width: screen.width,
                height: screen.height,
                transform: `scale(${scale})`,
              }}
              onLoad={() => setLoaded((count) => count + 1)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function post(
  target: MessageEventSource,
  appearance: PublicBookingAppearanceDto,
) {
  (target as Window).postMessage(
    { type: "booking:preview-appearance", version: 1, appearance },
    window.location.origin,
  );
}
