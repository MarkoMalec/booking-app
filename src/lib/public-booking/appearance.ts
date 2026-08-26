import { z } from "zod";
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

export function bookingAppearanceFromSettings(settings: {
  bookingPrimaryColor: string;
  bookingBackgroundColor: string;
  bookingSurfaceColor: string;
  bookingBorderColor: string;
  bookingSummaryColor: string;
  bookingTextColor: string;
  bookingCornerRadius: number;
  bookingFontFamily: string;
  bookingDensity: string;
  bookingShowLocationContact: boolean;
  bookingShowWorkerImages: boolean;
  bookingCardShadow: boolean;
}): PublicBookingAppearanceDto {
  const parsed = bookingAppearanceSchema.safeParse({
    primaryColor: settings.bookingPrimaryColor,
    backgroundColor: settings.bookingBackgroundColor,
    surfaceColor: settings.bookingSurfaceColor,
    borderColor: settings.bookingBorderColor,
    summaryColor: settings.bookingSummaryColor,
    textColor: settings.bookingTextColor,
    cornerRadius: settings.bookingCornerRadius,
    fontFamily: settings.bookingFontFamily,
    density: settings.bookingDensity,
    showLocationContact: settings.bookingShowLocationContact,
    showWorkerImages: settings.bookingShowWorkerImages,
    cardShadow: settings.bookingCardShadow,
  });
  return parsed.success ? parsed.data : DEFAULT_BOOKING_APPEARANCE;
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
