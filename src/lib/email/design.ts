import { z } from "zod";
import {
  brandIdentityFromSettings,
  type BrandIdentity,
  type BrandIdentitySettings,
} from "../branding/identity.ts";

/**
 * Owner-editable design contract for the transactional e-mail templates.
 *
 * The set of options is intentionally small: colours, spacing, radii, type
 * sizes, the logo and the button. Structural variation is expressed through
 * named layout presets instead of free-form layout controls, so every
 * combination stays a well-behaved e-mail.
 */

export const EMAIL_TEMPLATE_TYPES = [
  "BOOKING_CONFIRMED",
  "BOOKING_CHANGED",
  "BOOKING_CANCELLED",
  "BOOKING_REMINDER",
  "WAITLIST_JOINED",
  "WAITLIST_OFFER",
  "WAITLIST_CLOSED",
] as const;
export type EmailTemplateType = (typeof EMAIL_TEMPLATE_TYPES)[number];

export const EMAIL_LAYOUTS = ["NEW_YORK", "OSLO", "KYOTO", "MILANO"] as const;
export type EmailLayout = (typeof EMAIL_LAYOUTS)[number];

export const EMAIL_FONT_FAMILIES = ["POPPINS", "SYSTEM", "SERIF"] as const;
export type EmailFontFamily = (typeof EMAIL_FONT_FAMILIES)[number];

export const EMAIL_LAYOUT_LABELS: Record<
  EmailLayout,
  { name: string; description: string }
> = {
  NEW_YORK: {
    name: "New York",
    description:
      "Uredničko: tamna traka zaglavlja, veliki naslov i mirni redovi s detaljima.",
  },
  OSLO: {
    name: "Oslo",
    description:
      "Minimalno i prozračno: logotip na podlozi, tanke linije, puno bjeline.",
  },
  KYOTO: {
    name: "Kyoto",
    description:
      "Smireno: centrirana kartica s naglasnom linijom i mekim zaobljenjem.",
  },
  MILANO: {
    name: "Milano",
    description:
      "Izraženo: naglasna ploha u zaglavlju, oznaka statusa i detalji u dva stupca.",
  },
};

export const EMAIL_TEMPLATE_LABELS: Record<
  EmailTemplateType,
  { name: string; description: string }
> = {
  BOOKING_CONFIRMED: {
    name: "Rezervacija potvrđena",
    description: "Šalje se kada je termin potvrđen.",
  },
  BOOKING_CHANGED: {
    name: "Rezervacija promijenjena",
    description: "Šalje se kada se termin, usluga ili djelatnik promijene.",
  },
  BOOKING_CANCELLED: {
    name: "Rezervacija otkazana",
    description: "Šalje se kada je termin otkazan.",
  },
  BOOKING_REMINDER: {
    name: "Podsjetnik na termin",
    description: "Šalje se prije dolaska kao podsjetnik.",
  },
  WAITLIST_JOINED: {
    name: "Lista čekanja — prijava",
    description: "Potvrda da je klijent na listi čekanja i što je zatražio.",
  },
  WAITLIST_OFFER: {
    name: "Lista čekanja — oslobođen termin",
    description:
      "Šalje se čim se oslobodi termin koji odgovara zahtjevu. Sadrži poveznicu za potvrdu.",
  },
  WAITLIST_CLOSED: {
    name: "Lista čekanja — zatvoreno",
    description:
      "Šalje se kada prijava više nije aktivna: termin je preuzet, razdoblje je isteklo ili je prijava otkazana.",
  },
};

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Unesite HEX boju.");

export const emailDesignSchema = z
  .object({
    // Colours
    pageBackground: hexColor,
    cardBackground: hexColor,
    headerBackground: hexColor,
    headerTextColor: hexColor,
    headingColor: hexColor,
    bodyTextColor: hexColor,
    mutedTextColor: hexColor,
    accentColor: hexColor,
    borderColor: hexColor,
    panelBackground: hexColor,
    buttonBackground: hexColor,
    buttonTextColor: hexColor,
    // Typography
    fontFamily: z.enum(EMAIL_FONT_FAMILIES),
    headingFontSize: z.number().int().min(18).max(44),
    bodyFontSize: z.number().int().min(12).max(20),
    // Shape and spacing
    contentPadding: z.number().int().min(12).max(56),
    sectionSpacing: z.number().int().min(8).max(48),
    cardRadius: z.number().int().min(0).max(32),
    buttonRadius: z.number().int().min(0).max(32),
    buttonPaddingY: z.number().int().min(6).max(24),
    borderWidth: z.number().int().min(0).max(4),
    // Logo
    showLogo: z.boolean(),
    logoUrl: z
      .string()
      .trim()
      .max(500)
      .url("Unesite potpunu poveznicu do logotipa.")
      .or(z.literal("")),
    logoWidth: z.number().int().min(40).max(260),
    // Footer
    footerNote: z.string().trim().max(200),
  })
  .strict();

export type EmailDesign = z.infer<typeof emailDesignSchema>;

export const emailTemplateOptionsSchema = z
  .object({
    layout: z.enum(EMAIL_LAYOUTS),
    includeCalendarLink: z.boolean(),
  })
  .strict();

export type EmailTemplateOptions = z.infer<typeof emailTemplateOptionsSchema>;

export const emailTemplateSettingsSchema = z
  .object({
    design: emailDesignSchema,
    templates: z.object(
      Object.fromEntries(
        EMAIL_TEMPLATE_TYPES.map((type) => [type, emailTemplateOptionsSchema]),
      ) as Record<EmailTemplateType, typeof emailTemplateOptionsSchema>,
    ),
  })
  .strict();

export type EmailTemplateSettings = z.infer<typeof emailTemplateSettingsSchema>;

/** Sloth dashboard palette (`.dashboard-theme` in `~/styles/globals.css`). */
export const DEFAULT_EMAIL_DESIGN: EmailDesign = {
  pageBackground: "#F3ECDD",
  cardBackground: "#FFFDF9",
  headerBackground: "#183126",
  headerTextColor: "#F3ECDD",
  headingColor: "#183126",
  bodyTextColor: "#3E5248",
  mutedTextColor: "#7C8A83",
  accentColor: "#D86F3D",
  borderColor: "#D5CABA",
  panelBackground: "#F1EFE6",
  buttonBackground: "#183126",
  buttonTextColor: "#FFFDF9",
  fontFamily: "POPPINS",
  headingFontSize: 28,
  bodyFontSize: 15,
  contentPadding: 32,
  sectionSpacing: 24,
  cardRadius: 18,
  buttonRadius: 10,
  buttonPaddingY: 13,
  borderWidth: 1,
  showLogo: true,
  logoUrl: "",
  logoWidth: 132,
  footerNote: "",
};

export const DEFAULT_EMAIL_TEMPLATE_OPTIONS: Record<
  EmailTemplateType,
  EmailTemplateOptions
> = {
  BOOKING_CONFIRMED: { layout: "NEW_YORK", includeCalendarLink: true },
  BOOKING_CHANGED: { layout: "NEW_YORK", includeCalendarLink: true },
  BOOKING_CANCELLED: { layout: "OSLO", includeCalendarLink: false },
  BOOKING_REMINDER: { layout: "KYOTO", includeCalendarLink: true },
  WAITLIST_JOINED: { layout: "OSLO", includeCalendarLink: false },
  WAITLIST_OFFER: { layout: "MILANO", includeCalendarLink: false },
  WAITLIST_CLOSED: { layout: "OSLO", includeCalendarLink: false },
};

export const DEFAULT_EMAIL_TEMPLATE_SETTINGS: EmailTemplateSettings = {
  design: DEFAULT_EMAIL_DESIGN,
  templates: DEFAULT_EMAIL_TEMPLATE_OPTIONS,
};

export type EmailTemplateSettingsSource = BrandIdentitySettings & {
  emailDesign: unknown;
  emailTemplates: unknown;
};

/**
 * Unsaved e-mail design falls back to the brand identity, so a business that
 * only filled in "Identitet" already has on-brand e-mails.
 */
export function emailDesignFromBrandIdentity(
  identity: BrandIdentity,
): EmailDesign {
  const [primary, accent, surface] = identity.colors;
  return {
    ...DEFAULT_EMAIL_DESIGN,
    pageBackground: surface?.value ?? DEFAULT_EMAIL_DESIGN.pageBackground,
    headerBackground: primary?.value ?? DEFAULT_EMAIL_DESIGN.headerBackground,
    headerTextColor: readableForeground(
      primary?.value ?? DEFAULT_EMAIL_DESIGN.headerBackground,
    ),
    headingColor: primary?.value ?? DEFAULT_EMAIL_DESIGN.headingColor,
    accentColor: accent?.value ?? DEFAULT_EMAIL_DESIGN.accentColor,
    buttonBackground: primary?.value ?? DEFAULT_EMAIL_DESIGN.buttonBackground,
    buttonTextColor: readableForeground(
      primary?.value ?? DEFAULT_EMAIL_DESIGN.buttonBackground,
    ),
    fontFamily: identity.fontFamily,
    logoUrl: identity.logoUrl,
  };
}

export function emailTemplateSettingsFromSettings(
  settings: EmailTemplateSettingsSource,
): EmailTemplateSettings {
  const identity = brandIdentityFromSettings(settings);
  const brandDefaults = emailDesignFromBrandIdentity(identity);

  const design = emailDesignSchema.safeParse({
    ...brandDefaults,
    ...(isRecord(settings.emailDesign) ? settings.emailDesign : {}),
  });
  const stored = isRecord(settings.emailTemplates) ? settings.emailTemplates : {};

  return {
    design: design.success ? design.data : brandDefaults,
    templates: Object.fromEntries(
      EMAIL_TEMPLATE_TYPES.map((type) => {
        const parsed = emailTemplateOptionsSchema.safeParse({
          ...DEFAULT_EMAIL_TEMPLATE_OPTIONS[type],
          ...(isRecord(stored[type]) ? stored[type] : {}),
        });
        return [
          type,
          parsed.success ? parsed.data : DEFAULT_EMAIL_TEMPLATE_OPTIONS[type],
        ];
      }),
    ) as Record<EmailTemplateType, EmailTemplateOptions>,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function emailFontStack(fontFamily: EmailFontFamily) {
  if (fontFamily === "SERIF")
    return "Georgia, 'Times New Roman', Times, serif";
  if (fontFamily === "SYSTEM")
    return "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  return "Poppins, 'Helvetica Neue', Helvetica, Arial, sans-serif";
}

function channels(hex: string) {
  return [1, 3, 5].map((offset) =>
    Number.parseInt(hex.slice(offset, offset + 2), 16),
  );
}

function luminance(hex: string) {
  return channels(hex)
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

export function readableForeground(background: string) {
  return contrastRatio("#FFFFFF", background) >=
    contrastRatio("#18181B", background)
    ? "#FFFFFF"
    : "#18181B";
}

/** `rgba()` is unreliable in e-mail clients, so tints are flattened to hex. */
export function mixHex(foreground: string, background: string, amount: number) {
  const ratio = Math.min(1, Math.max(0, amount));
  const [fr = 0, fg = 0, fb = 0] = channels(foreground);
  const [br = 0, bg = 0, bb = 0] = channels(background);
  return `#${[
    Math.round(fr * ratio + br * (1 - ratio)),
    Math.round(fg * ratio + bg * (1 - ratio)),
    Math.round(fb * ratio + bb * (1 - ratio)),
  ]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}
