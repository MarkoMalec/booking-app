import { z } from "zod";
import { PERMISSION_CATALOG } from "~/lib/authorization/permissions";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().default("");
const scopedId = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{1,128}$/);

export const locationSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    addressLine1: optionalText(160),
    addressLine2: optionalText(160),
    postalCode: optionalText(20),
    city: optionalText(100),
    countryCode: z
      .string()
      .trim()
      .length(2)
      .transform((value) => value.toUpperCase()),
    contactEmail: z
      .string()
      .trim()
      .email()
      .max(254)
      .optional()
      .or(z.literal("")),
    contactPhone: optionalText(30),
    timezone: z.string().trim().min(1).max(100),
    publicBookingEnabled: z.boolean(),
  })
  .strict();

export const permissionOverrideSchema = z
  .object({
    granteeMembershipId: scopedId,
    locationId: scopedId.nullable().optional(),
    permission: z.enum(
      PERMISSION_CATALOG.map((entry) => entry.key) as [
        (typeof PERMISSION_CATALOG)[number]["key"],
        ...(typeof PERMISSION_CATALOG)[number]["key"][],
      ],
    ),
    effect: z.enum(["ALLOW", "DENY"]).nullable(),
  })
  .strict();

export const locationMembershipSchema = z
  .object({
    membershipId: scopedId,
    locationId: scopedId,
    role: z.enum(["MANAGER", "VIEWER"]).nullable(),
  })
  .strict();

export const workerTransferCreateSchema = z
  .object({
    workerId: z.number().int().positive(),
    sourceLocationId: scopedId,
    destinationLocationId: scopedId,
    requestKind: z.enum(["OFFER", "REQUEST"]),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    reason: optionalText(500),
  })
  .strict()
  .refine((value) => value.sourceLocationId !== value.destinationLocationId, {
    message: "Izvorna i odredišna lokacija moraju biti različite.",
    path: ["destinationLocationId"],
  })
  .refine((value) => value.startsAt < value.endsAt, {
    message: "Završetak mora biti nakon početka.",
    path: ["endsAt"],
  });

export const workerTransferDecisionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT", "CANCEL", "REVOKE"]),
    note: optionalText(500),
  })
  .strict();
