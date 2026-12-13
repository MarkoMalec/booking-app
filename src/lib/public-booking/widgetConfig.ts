import { z } from "zod";

/**
 * How the booking widget shows on the owner's website. Saved on the business,
 * so the snippet is one line (`data-key`) and changes apply without re-pasting:
 * `public/booking-widget.js` fetches this from
 * `/api/v1/public/businesses/[slug]/widget`.
 *
 * Positioning follows the SmartSite chat: the button sits `x` px from its side
 * and `y` px from the bottom, with optional overrides up to 991, 786 and 576 px
 * wide. A size without an override uses the next larger one's.
 */

/** The widget page's tabs (`?tab=`). Here, not in the client component: a server page can't read a client module's values. */
export const WIDGET_TABS = ["izgled", "prikaz", "instalacija"] as const;
export type WidgetTab = (typeof WIDGET_TABS)[number];

export const WIDGET_MODES = ["embed", "floating", "custom"] as const;
export const WIDGET_SIDES = ["left", "right"] as const;
export const WIDGET_BUTTON_STYLES = ["icon-text", "icon", "text"] as const;
export const WIDGET_OPENINGS = ["modal", "side-panel", "fullscreen"] as const;

/** Largest screen width (px) each override applies to, wide to narrow. */
export const WIDGET_BREAKPOINTS = {
  small: 991,
  tablet: 786,
  mobile: 576,
} as const;
export type WidgetBreakpoint = keyof typeof WIDGET_BREAKPOINTS;
export const WIDGET_BREAKPOINT_ORDER: WidgetBreakpoint[] = [
  "small",
  "tablet",
  "mobile",
];
export const WIDGET_OFFSET_LIMITS = { min: 0, max: 500 } as const;

const offset = z
  .number()
  .int()
  .min(WIDGET_OFFSET_LIMITS.min)
  .max(WIDGET_OFFSET_LIMITS.max);
const pointSchema = z.object({
  side: z.enum(WIDGET_SIDES),
  x: offset,
  y: offset,
});
export type WidgetPoint = z.infer<typeof pointSchema>;

export const widgetConfigSchema = z
  .object({
    mode: z.enum(WIDGET_MODES),
    /** Locks the widget to one location; null lets visitors choose. */
    locationSlug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .nullable(),
    position: pointSchema.extend({
      small: pointSchema.nullable(),
      tablet: pointSchema.nullable(),
      mobile: pointSchema.nullable(),
    }),
    buttonText: z.string().trim().min(1, "Upišite tekst gumba.").max(80),
    buttonStyle: z.enum(WIDGET_BUTTON_STYLES),
    /** Null follows the form's main colour (Izgled forme). */
    buttonColor: z
      .string()
      .regex(/^#[0-9A-F]{6}$/i, "Unesite HEX boju.")
      .nullable(),
    opening: z.enum(WIDGET_OPENINGS),
    /** Embedded form: widest it grows and first height on desktop. */
    maxWidth: z.number().int().min(480).max(1600),
    height: z.number().int().min(620).max(1800),
  })
  .strict();

export type WidgetConfig = z.infer<typeof widgetConfigSchema>;
export type WidgetPosition = WidgetConfig["position"];

export const DEFAULT_WIDGET_CONFIG: WidgetConfig = {
  mode: "floating",
  locationSlug: null,
  position: {
    side: "right",
    x: 24,
    y: 24,
    small: null,
    tablet: null,
    mobile: null,
  },
  buttonText: "Rezerviraj termin",
  buttonStyle: "icon-text",
  buttonColor: null,
  opening: "fullscreen",
  maxWidth: 1220,
  height: 720,
};

/** The stored JSON, or the defaults when it is missing or no longer valid. */
export function widgetConfigFromSettings(stored: unknown): WidgetConfig {
  const parsed = widgetConfigSchema.safeParse(
    stored && typeof stored === "object"
      ? { ...DEFAULT_WIDGET_CONFIG, ...stored }
      : DEFAULT_WIDGET_CONFIG,
  );
  return parsed.success ? parsed.data : DEFAULT_WIDGET_CONFIG;
}

/** What a breakpoint without its own position uses (shown in the editor). */
export function inheritedWidgetPoint(
  position: WidgetPosition,
  breakpoint: WidgetBreakpoint,
): WidgetPoint {
  let point: WidgetPoint = {
    side: position.side,
    x: position.x,
    y: position.y,
  };
  for (const current of WIDGET_BREAKPOINT_ORDER) {
    if (current === breakpoint) return point;
    point = position[current] ?? point;
  }
  return point;
}

/** The website snippet. Cache/CDN opt-outs keep the loader running as shipped. */
export function widgetInstallSnippet(appOrigin: string, businessSlug: string) {
  return `<script data-no-optimize="1" data-no-defer="1" data-cfasync="false" src="${appOrigin}/booking-widget.js" data-key="${businessSlug}" async></script>`;
}
