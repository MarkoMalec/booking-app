import { z } from "zod";
import {
  brandIdentityFromSettings,
  type BrandIdentity,
  type BrandIdentitySettings,
} from "../branding/identity.ts";
import type { PublicBookingAppearanceDto } from "./contracts.ts";

export const BOOKING_FONT_FAMILIES = ["POPPINS", "SYSTEM", "SERIF"] as const;
export const BOOKING_DENSITIES = ["COMFORTABLE", "COMPACT"] as const;

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Unesite HEX boju.");

function rgb(hex: string) {
  return [1, 3, 5].map((offset) =>
    Number.parseInt(hex.slice(offset, offset + 2), 16),
  );
}

function luminance(hex: string) {
  return rgb(hex)
    .map((channel) => channel / 255)
    .map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    )
    .reduce(
      (total, channel, index) =>
        total + channel * ([0.2126, 0.7152, 0.0722][index] ?? 0),
      0,
    );
}

export function contrastRatio(first: string, second: string) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

export const bookingAppearanceSchema = z
  .object({
    primaryColor: hexColor,
    backgroundColor: hexColor,
    surfaceColor: hexColor,
    borderColor: hexColor,
    summaryColor: hexColor,
    textColor: hexColor,
    cornerRadius: z.number().int().min(0).max(32),
    fontFamily: z.enum(BOOKING_FONT_FAMILIES),
    density: z.enum(BOOKING_DENSITIES),
    showLocationContact: z.boolean(),
    showWorkerImages: z.boolean(),
    cardShadow: z.boolean(),
  })
  .strict()
  .superRefine((value, context) => {
    if (contrastRatio(value.textColor, value.surfaceColor) < 4.5) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tekst i površina moraju imati čitljiv kontrast.",
        path: ["textColor"],
      });
    }
    if (contrastRatio(value.textColor, value.summaryColor) < 4.5) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tekst i sažetak moraju imati čitljiv kontrast.",
        path: ["summaryColor"],
      });
    }
  });

export const DEFAULT_BOOKING_APPEARANCE: PublicBookingAppearanceDto = {
  primaryColor: "#E5B585",
  backgroundColor: "#F7F5F2",
  surfaceColor: "#FFFFFF",
  borderColor: "#E4E4E7",
  summaryColor: "#F4F4FF",
  textColor: "#18181B",
  cornerRadius: 16,
  fontFamily: "POPPINS",
  density: "COMFORTABLE",
  showLocationContact: true,
  showWorkerImages: true,
  cardShadow: true,
};

export type BookingAppearanceInput = z.infer<typeof bookingAppearanceSchema>;

/** The colours a business may override; everything else is booking-only. */
export const BOOKING_COLOR_KEYS = [
  "primaryColor",
  "backgroundColor",
  "surfaceColor",
  "borderColor",
  "summaryColor",
  "textColor",
] as const;

export type BookingColorKey = (typeof BOOKING_COLOR_KEYS)[number];
export type BookingColors = Record<BookingColorKey, string>;
export type BookingColorOverrides = Record<BookingColorKey, string | null>;

/**
 * What the form is saved as: every colour may be `null`, meaning "keep
 * inheriting this one from Identitet". The readable-contrast rules are checked
 * on the *resolved* palette instead, in `resolveBookingAppearance`.
 */
export const bookingAppearanceOverrideSchema = z
  .object({
    primaryColor: hexColor.nullable(),
    backgroundColor: hexColor.nullable(),
    surfaceColor: hexColor.nullable(),
    borderColor: hexColor.nullable(),
    summaryColor: hexColor.nullable(),
    textColor: hexColor.nullable(),
    cornerRadius: z.number().int().min(0).max(32),
    fontFamily: z.enum(BOOKING_FONT_FAMILIES),
    density: z.enum(BOOKING_DENSITIES),
    showLocationContact: z.boolean(),
    showWorkerImages: z.boolean(),
    cardShadow: z.boolean(),
  })
  .strict();

export type BookingAppearanceOverrideInput = z.infer<
  typeof bookingAppearanceOverrideSchema
>;

function mixHex(base: string, towards: string, ratio: number) {
  const [baseRgb, towardsRgb] = [rgb(base), rgb(towards)];
  const channels = [0, 1, 2].map((index) => {
    const from = baseRgb[index] ?? 0;
    const to = towardsRgb[index] ?? 0;
    return Math.round(from + (to - from) * ratio);
  });
  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

/**
 * The booking palette a business gets from "Identitet" alone.
 *
 * The identity's first three colours have fixed jobs (header/buttons, accent,
 * surface), the same ones the e-mail templates read. The form needs three more
 * — border, summary panel and text — which are derived from the surface so the
 * result stays on-brand and readable no matter which colours were picked.
 */
export function bookingAppearanceFromBrandIdentity(
  identity: BrandIdentity,
): PublicBookingAppearanceDto {
  const [primary, accent, surface] = identity.colors;
  const surfaceValue =
    surface?.value ?? DEFAULT_BOOKING_APPEARANCE.surfaceColor;
  const textValue = readableForeground(surfaceValue);
  return {
    ...DEFAULT_BOOKING_APPEARANCE,
    primaryColor: primary?.value ?? DEFAULT_BOOKING_APPEARANCE.primaryColor,
    backgroundColor: surfaceValue,
    surfaceColor: surfaceValue,
    borderColor: mixHex(surfaceValue, textValue, 0.18),
    summaryColor: mixHex(
      surfaceValue,
      accent?.value ?? DEFAULT_BOOKING_APPEARANCE.summaryColor,
      0.18,
    ),
    textColor: textValue,
    fontFamily: identity.fontFamily,
  };
}

export type BookingAppearanceSettings = BrandIdentitySettings & {
  bookingPrimaryColor: string | null;
  bookingBackgroundColor: string | null;
  bookingSurfaceColor: string | null;
  bookingBorderColor: string | null;
  bookingSummaryColor: string | null;
  bookingTextColor: string | null;
  bookingCornerRadius: number;
  bookingFontFamily: string;
  bookingDensity: string;
  bookingShowLocationContact: boolean;
  bookingShowWorkerImages: boolean;
  bookingCardShadow: boolean;
};

/**
 * The settings columns `bookingAppearanceFromSettings` needs, as a Prisma
 * `select` fragment. Spread it wherever a public page loads a business so the
 * palette travels with the data instead of being fetched separately.
 */
export const bookingAppearanceSelect = {
  brandColors: true,
  brandFontFamily: true,
  brandLogoUrl: true,
  bookingPrimaryColor: true,
  bookingBackgroundColor: true,
  bookingSurfaceColor: true,
  bookingBorderColor: true,
  bookingSummaryColor: true,
  bookingTextColor: true,
  bookingCornerRadius: true,
  bookingFontFamily: true,
  bookingDensity: true,
  bookingShowLocationContact: true,
  bookingShowWorkerImages: true,
  bookingCardShadow: true,
} as const;

/** Which colours the settings row overrides; `null` means inherited. */
export function bookingColorOverridesFromSettings(
  settings: BookingAppearanceSettings,
): BookingColorOverrides {
  return {
    primaryColor: settings.bookingPrimaryColor,
    backgroundColor: settings.bookingBackgroundColor,
    surfaceColor: settings.bookingSurfaceColor,
    borderColor: settings.bookingBorderColor,
    summaryColor: settings.bookingSummaryColor,
    textColor: settings.bookingTextColor,
  };
}

/** `booking override ?? identity default`, one colour at a time. */
export function resolveBookingAppearance(
  identityDefaults: PublicBookingAppearanceDto,
  overrides: BookingColorOverrides,
  rest: Omit<PublicBookingAppearanceDto, BookingColorKey>,
): PublicBookingAppearanceDto {
  const colors = Object.fromEntries(
    BOOKING_COLOR_KEYS.map((key) => [
      key,
      overrides[key] ?? identityDefaults[key],
    ]),
  ) as BookingColors;
  return { ...rest, ...colors };
}

export function bookingAppearanceFromSettings(
  settings: BookingAppearanceSettings,
): PublicBookingAppearanceDto {
  const identityDefaults = bookingAppearanceFromBrandIdentity(
    brandIdentityFromSettings(settings),
  );
  const resolved = resolveBookingAppearance(
    identityDefaults,
    bookingColorOverridesFromSettings(settings),
    {
      cornerRadius: settings.bookingCornerRadius,
      fontFamily:
        settings.bookingFontFamily as PublicBookingAppearanceDto["fontFamily"],
      density: settings.bookingDensity as PublicBookingAppearanceDto["density"],
      showLocationContact: settings.bookingShowLocationContact,
      showWorkerImages: settings.bookingShowWorkerImages,
      cardShadow: settings.bookingCardShadow,
    },
  );
  const parsed = bookingAppearanceSchema.safeParse(resolved);
  if (parsed.success) return parsed.data;
  // A palette that fails the contrast rules must not black out the form: fall
  // back to the identity-derived defaults, then to the stock palette.
  const fallback = bookingAppearanceSchema.safeParse(identityDefaults);
  return fallback.success ? fallback.data : DEFAULT_BOOKING_APPEARANCE;
}

export function bookingFontStack(
  fontFamily: PublicBookingAppearanceDto["fontFamily"],
) {
  if (fontFamily === "SERIF") return "Georgia, 'Times New Roman', serif";
  if (fontFamily === "SYSTEM")
    return "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif";
  return "var(--font-poppins), ui-sans-serif, system-ui, sans-serif";
}

export function hexToHslChannels(hex: string) {
  const [red = 0, green = 0, blue = 0] = rgb(hex).map(
    (channel) => channel / 255,
  );
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  if (delta) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;
  const lightness = (max + min) / 2;
  const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0;
  return `${hue} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%`;
}

export function readableForeground(background: string) {
  return contrastRatio("#FFFFFF", background) >=
    contrastRatio("#18181B", background)
    ? "#FFFFFF"
    : "#18181B";
}

/**
 * The shadcn colour tokens a business palette maps onto.
 *
 * Every client-facing page — booking form, confirmation, waiting list — spreads
 * this onto its outermost element, so `bg-primary`, `text-muted-foreground`,
 * `border` and friends resolve to the salon's identity instead of the stock
 * `:root` palette in `~/styles/globals.css`.
 *
 * Only three colours are configured (primary, surface, text); the rest are
 * derived from them so a dark or unusual brand surface still reads. Muted text
 * in particular is stepped back towards the text colour until it clears the
 * 4.5:1 contrast the appearance form itself enforces.
 */
export function bookingThemeVariables(
  appearance: PublicBookingAppearanceDto,
): Record<string, string> {
  const { primaryColor, surfaceColor, textColor, borderColor } = appearance;
  const accent = mixHex(surfaceColor, primaryColor, 0.12);
  return {
    "--primary": hexToHslChannels(primaryColor),
    "--primary-foreground": hexToHslChannels(readableForeground(primaryColor)),
    "--background": hexToHslChannels(surfaceColor),
    "--foreground": hexToHslChannels(textColor),
    "--card": hexToHslChannels(surfaceColor),
    "--card-foreground": hexToHslChannels(textColor),
    "--popover": hexToHslChannels(surfaceColor),
    "--popover-foreground": hexToHslChannels(textColor),
    "--muted": hexToHslChannels(mixHex(surfaceColor, textColor, 0.06)),
    "--muted-foreground": hexToHslChannels(
      readableMuted(textColor, surfaceColor),
    ),
    "--accent": hexToHslChannels(accent),
    "--accent-foreground": hexToHslChannels(readableForeground(accent)),
    "--secondary": hexToHslChannels(mixHex(surfaceColor, textColor, 0.08)),
    "--secondary-foreground": hexToHslChannels(textColor),
    "--border": hexToHslChannels(borderColor),
    "--input": hexToHslChannels(borderColor),
    "--ring": hexToHslChannels(primaryColor),
    "--radius": `${appearance.cornerRadius}px`,
  };
}

/**
 * The dimmest version of `text` that still reads on `surface`. Starts at the
 * usual secondary-text mix and walks back towards full contrast rather than
 * shipping grey-on-grey when a business picks a low-contrast surface.
 */
export function readableMuted(text: string, surface: string) {
  for (let ratio = 0.45; ratio > 0; ratio -= 0.05) {
    const candidate = mixHex(text, surface, ratio);
    if (contrastRatio(candidate, surface) >= 4.5) return candidate;
  }
  return text;
}
