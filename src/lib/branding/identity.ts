import { z } from "zod";

/**
 * Brand identity ("Brend") is the single source of truth for the colours and
 * typography a business uses in its own communication. The e-mail templates
 * and the public booking form inherit it until they override a value.
 */

export const BRAND_FONT_FAMILIES = ["POPPINS", "SYSTEM", "SERIF"] as const;
export type BrandFontFamily = (typeof BRAND_FONT_FAMILIES)[number];

export const BRAND_FONT_LABELS: Record<BrandFontFamily, string> = {
  POPPINS: "Poppins",
  SYSTEM: "Sistemski font",
  SERIF: "Elegantni serif",
};

export const MAX_BRAND_COLORS = 8;

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Unesite HEX boju.");

export const brandColorSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Neispravan identifikator boje."),
    label: z.string().trim().min(1, "Unesite naziv boje.").max(40),
    value: hexColor,
  })
  .strict();

export const brandIdentitySchema = z
  .object({
    colors: z
      .array(brandColorSchema)
      .min(1, "Zadržite barem jednu boju brenda.")
      .max(MAX_BRAND_COLORS, `Najviše ${MAX_BRAND_COLORS} boja brenda.`)
      .superRefine((colors, context) => {
        const seen = new Set<string>();
        colors.forEach((color, index) => {
          if (seen.has(color.id)) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Identifikatori boja moraju biti jedinstveni.",
              path: [index, "id"],
            });
          }
          seen.add(color.id);
        });
      }),
    fontFamily: z.enum(BRAND_FONT_FAMILIES),
    logoUrl: z
      .string()
      .trim()
      .max(500)
      .url("Unesite potpunu poveznicu do logotipa.")
      .or(z.literal(""))
      .default(""),
  })
  .strict();

export type BrandColor = z.infer<typeof brandColorSchema>;
export type BrandIdentity = z.infer<typeof brandIdentitySchema>;

/** Sloth dashboard palette (`.dashboard-theme` in `~/styles/globals.css`). */
export const DEFAULT_BRAND_IDENTITY: BrandIdentity = {
  colors: [
    { id: "primary", label: "Primarna", value: "#183126" },
    { id: "accent", label: "Naglasak", value: "#D86F3D" },
    { id: "surface", label: "Podloga", value: "#F3ECDD" },
  ],
  fontFamily: "POPPINS",
  logoUrl: "",
};

export type BrandIdentitySettings = {
  brandColors: unknown;
  brandFontFamily: string;
  brandLogoUrl: string | null;
};

export function brandIdentityFromSettings(
  settings: BrandIdentitySettings,
): BrandIdentity {
  const parsed = brandIdentitySchema.safeParse({
    colors: settings.brandColors ?? DEFAULT_BRAND_IDENTITY.colors,
    fontFamily: settings.brandFontFamily,
    logoUrl: settings.brandLogoUrl ?? "",
  });
  return parsed.success ? parsed.data : DEFAULT_BRAND_IDENTITY;
}

/** Stable, unique, slug-like id for a newly added colour. */
export function nextBrandColorId(existing: BrandColor[]) {
  const used = new Set(existing.map((color) => color.id));
  for (let index = existing.length + 1; ; index += 1) {
    const candidate = `boja-${index}`;
    if (!used.has(candidate)) return candidate;
  }
}

export function brandColorValue(
  identity: BrandIdentity,
  id: string,
  fallback: string,
) {
  return identity.colors.find((color) => color.id === id)?.value ?? fallback;
}
