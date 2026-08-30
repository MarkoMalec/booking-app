import { z } from "zod";

/** Kept in sync with `businessProfileSchema` in `~/lib/scheduling/contracts`. */
export const BUSINESS_TYPES = [
  ["NAIL_SALON", "Salon za nokte"],
  ["BEAUTY_SALON", "Kozmetički salon"],
  ["BARBER_SHOP", "Barbershop"],
  ["HAIR_SALON", "Frizerski salon"],
  ["SPA", "Spa i wellness"],
  ["OTHER", "Ostalo"],
] as const;

const optionalText = (max: number) => z.string().trim().max(max).default("");

export const onboardingBusinessSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, { message: "Unesite naziv poslovanja." })
    .max(120, { message: "Naziv je predugačak." }),
  businessType: z.enum([
    "NAIL_SALON",
    "BEAUTY_SALON",
    "BARBER_SHOP",
    "HAIR_SALON",
    "SPA",
    "OTHER",
  ]),
  contactPhone: optionalText(30),
  currency: z
    .string()
    .trim()
    .length(3, { message: "Valuta mora imati 3 slova." })
    .transform((value) => value.toUpperCase())
    .default("EUR"),
  timezone: z.string().trim().min(1).max(100).default("Europe/Zagreb"),
});

export const onboardingLocationSchema = z.object({
  locationName: z
    .string()
    .trim()
    .min(2, { message: "Unesite naziv lokacije." })
    .max(120, { message: "Naziv je predugačak." }),
  addressLine1: optionalText(160),
  postalCode: optionalText(20),
  city: optionalText(100),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .transform((value) => value.toUpperCase())
    .default("HR"),
  locationPhone: optionalText(30),
});

export const onboardingSchema = onboardingBusinessSchema.merge(
  onboardingLocationSchema,
);

export type OnboardingBusinessValues = z.input<typeof onboardingBusinessSchema>;
export type OnboardingLocationValues = z.input<typeof onboardingLocationSchema>;
export type OnboardingValues = z.input<typeof onboardingSchema>;
export type OnboardingInput = z.output<typeof onboardingSchema>;
