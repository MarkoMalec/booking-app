import {
  emailFontStack,
  mixHex,
  readableForeground,
  type EmailDesign,
  type EmailLayout,
  type EmailTemplateOptions,
} from "../lib/email/design.ts";

/**
 * A resolved theme is everything a template needs to render: the owner's design
 * tokens plus the structural decisions the chosen layout preset makes.
 * Templates never branch on raw token values — they read this object.
 */

export type HeaderStyle = "BAND" | "PLAIN" | "ACCENT_BAR" | "ACCENT_BLOCK";
export type DetailStyle = "ROWS" | "AIRY" | "PANEL" | "GRID";

export type LayoutPreset = {
  header: HeaderStyle;
  align: "left" | "center";
  details: DetailStyle;
  buttonWidth: "AUTO" | "FULL";
  /** Multiplier applied to the owner's spacing and padding tokens. */
  spacingScale: number;
  paddingScale: number;
  /** Extra corner rounding on top of the owner's radius token. */
  radiusBonus: number;
  headingWeight: 600 | 700;
  headingLetterSpacing: string;
  uppercaseEyebrow: boolean;
};

const LAYOUT_PRESETS: Record<EmailLayout, LayoutPreset> = {
  NEW_YORK: {
    header: "BAND",
    align: "left",
    details: "ROWS",
    buttonWidth: "AUTO",
    spacingScale: 1,
    paddingScale: 1,
    radiusBonus: 0,
    headingWeight: 700,
    headingLetterSpacing: "-0.4px",
    uppercaseEyebrow: true,
  },
  OSLO: {
    header: "PLAIN",
    align: "left",
    details: "AIRY",
    buttonWidth: "AUTO",
    spacingScale: 1.35,
    paddingScale: 1.15,
    radiusBonus: 0,
    headingWeight: 600,
    headingLetterSpacing: "-0.2px",
    uppercaseEyebrow: true,
  },
  KYOTO: {
    header: "ACCENT_BAR",
    align: "center",
    details: "PANEL",
    buttonWidth: "FULL",
    spacingScale: 1.1,
    paddingScale: 1,
    radiusBonus: 6,
    headingWeight: 600,
    headingLetterSpacing: "-0.2px",
    uppercaseEyebrow: true,
  },
  MILANO: {
    header: "ACCENT_BLOCK",
    align: "left",
    details: "GRID",
    buttonWidth: "FULL",
    spacingScale: 0.9,
    paddingScale: 0.95,
    radiusBonus: -4,
    headingWeight: 700,
    headingLetterSpacing: "-0.6px",
    uppercaseEyebrow: true,
  },
};

export type EmailTheme = {
  design: EmailDesign;
  layout: EmailLayout;
  preset: LayoutPreset;
  includeCalendarLink: boolean;
  fontStack: string;
  /** Padding inside the card. */
  padding: number;
  /** Vertical rhythm between blocks. */
  spacing: number;
  cardRadius: number;
  innerRadius: number;
  buttonRadius: number;
  border: string;
  hairline: string;
  softAccent: string;
  strongAccentText: string;
  headerForeground: string;
  buttonForeground: string;
  /** Tone lets one template recolour the accent without new owner options. */
  accent: string;
};

export type EmailTone = "POSITIVE" | "INFO" | "NEUTRAL" | "ATTENTION";

export function resolveEmailTheme(
  design: EmailDesign,
  options: EmailTemplateOptions,
  tone: EmailTone = "INFO",
): EmailTheme {
  const preset = LAYOUT_PRESETS[options.layout];
  const accent =
    tone === "NEUTRAL"
      ? mixHex(design.mutedTextColor, design.accentColor, 0.65)
      : design.accentColor;

  return {
    design,
    layout: options.layout,
    preset,
    includeCalendarLink: options.includeCalendarLink,
    fontStack: emailFontStack(design.fontFamily),
    padding: Math.round(design.contentPadding * preset.paddingScale),
    spacing: Math.round(design.sectionSpacing * preset.spacingScale),
    cardRadius: Math.max(0, design.cardRadius + preset.radiusBonus),
    innerRadius: Math.max(0, design.cardRadius + preset.radiusBonus - 6),
    buttonRadius: design.buttonRadius,
    border:
      design.borderWidth > 0
        ? `${design.borderWidth}px solid ${design.borderColor}`
        : "none",
    hairline: `1px solid ${mixHex(design.borderColor, design.cardBackground, 0.55)}`,
    softAccent: mixHex(accent, design.cardBackground, 0.12),
    strongAccentText: readableForeground(accent),
    headerForeground: design.headerTextColor,
    buttonForeground: design.buttonTextColor,
    accent,
  };
}

export const EMAIL_WIDTH = 600;
