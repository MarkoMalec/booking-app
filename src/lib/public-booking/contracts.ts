import { z } from "zod";

export const publicBusinessSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const publicLocationSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const positiveIdSchema = z.coerce.number().int().positive();
const orderedServiceIdsSchema = z
  .preprocess(
    (value) =>
      typeof value === "string"
        ? value
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean)
        : value,
    z.array(positiveIdSchema).min(1).max(6),
  )
  .refine((values) => new Set(values).size === values.length, {
    message: "The same service cannot be selected twice.",
  });

export const ANY_WORKER_VALUE = "any";

export const publicAvailabilityQuerySchema = z
  .object({
    locationSlug: publicLocationSlugSchema.optional(),
    workerId: positiveIdSchema.optional(),
    serviceIds: orderedServiceIdsSchema,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    maxSlots: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const publicAppointmentRequestSchema = z
  .object({
    workerId: positiveIdSchema.optional(),
    serviceIds: orderedServiceIdsSchema,
    startTime: z.coerce.date(),
    segments: z
      .array(
        z
          .object({
            serviceId: positiveIdSchema,
            workerId: positiveIdSchema,
            startTime: z.coerce.date(),
            endTime: z.coerce.date(),
          })
          .strict()
          .refine((segment) => segment.startTime < segment.endTime, {
            message: "A service segment must end after it starts.",
            path: ["endTime"],
          }),
      )
      .min(1)
      .max(6),
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    description: z.string().trim().max(160).optional().default(""),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.segments.length !== value.serviceIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Every selected service must have one itinerary segment.",
        path: ["segments"],
      });
    }
    value.serviceIds.forEach((serviceId, index) => {
      if (value.segments[index]?.serviceId !== serviceId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Service order must match the selected order.",
          path: ["segments", index, "serviceId"],
        });
      }
    });
    if (
      value.segments[0] &&
      value.segments[0].startTime.getTime() !== value.startTime.getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The booking start must match the first service.",
        path: ["startTime"],
      });
    }
    if (
      value.workerId &&
      value.segments.some((segment) => segment.workerId !== value.workerId)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "An explicitly selected worker must perform every service.",
        path: ["workerId"],
      });
    }
  });

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/);

export const confirmationTokenSchema = z
  .string()
  .min(32)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

export type PublicBookingWorkerDto = {
  id: number;
  name: string;
  image: string | null;
  bio: string | null;
  color: string | null;
  customDuration: number;
  customPrice: number;
};

export type PublicAvailabilitySlotDto = {
  startTime: string;
  endTime: string;
  timeZone: string;
  workerId: number;
  recommended: boolean;
  totalPrice: number;
  totalServiceMinutes: number;
  totalWaitMinutes: number;
  segments: PublicAvailabilitySegmentDto[];
};

export type PublicAvailabilitySegmentDto = {
  serviceId: number;
  workerId: number;
  startTime: string;
  endTime: string;
  timeZone: string;
  duration: number;
  price: number;
};

export type PublicBookingServiceDto = {
  id: number;
  name: string;
  description: string | null;
  duration: number;
  price: number;
  categoryId: string;
  workers: PublicBookingWorkerDto[];
};

export type PublicBookingCategoryDto = {
  id: string;
  name: string;
  services: PublicBookingServiceDto[];
};

export type PublicBookingLocationDto = {
  slug: string;
  name: string;
  address: string | null;
  city: string | null;
  contactPhone: string | null;
};

export type PublicBookingAppearanceDto = {
  primaryColor: string;
  backgroundColor: string;
  surfaceColor: string;
  borderColor: string;
  summaryColor: string;
  textColor: string;
  cornerRadius: number;
  fontFamily: "POPPINS" | "SYSTEM" | "SERIF";
  density: "COMFORTABLE" | "COMPACT";
  showLocationContact: boolean;
  showWorkerImages: boolean;
  cardShadow: boolean;
};

export type PublicBookingCatalogDto = {
  version: "v1";
  business: {
    slug: string;
    name: string;
    contactPhone: string | null;
    address: string | null;
    currency: string;
    timezone: string;
    bookingHorizonDays: number;
    minimumLeadMinutes: number;
    slotIntervalMinutes: number;
    multiServiceBookingMode:
      | "SINGLE_SERVICE"
      | "SAME_WORKER"
      | "PREFER_SAME_WORKER"
      | "ALLOW_DIFFERENT_WORKERS";
    maxInterServiceWaitMinutes: number;
    /**
     * Waiting list, as far as the public form needs to know it: whether to
     * offer it at all, how far ahead a request may reach and the promise the
     * client is given about being contacted.
     */
    waitlist: {
      enabled: boolean;
      maxHorizonDays: number;
      maxWindowDays: number;
      /** SEQUENTIAL holds the slot; the other modes are first-come. */
      exclusiveHold: boolean;
    };
    locations: PublicBookingLocationDto[];
    location: PublicBookingLocationDto;
    appearance: PublicBookingAppearanceDto;
    /**
     * The business is on a free demo plan. The page renders in full so the
     * owner can see and show it, but submissions are refused server-side.
     */
    demoMode: boolean;
  };
  categories: PublicBookingCategoryDto[];
};

export type PublicConfirmationDto = {
  version: "v1";
  business: {
    slug: string;
    name: string;
    contactPhone: string | null;
    address: string | null;
    timezone: string;
    currency: string;
    location: { slug: string; name: string };
    appearance: PublicBookingAppearanceDto;
  };
  /** Whether this link may still call the visit off, and why not if it may not. */
  cancellation: {
    allowed: boolean;
    reason: "DISABLED" | "TOO_LATE" | "PASSED" | "ALREADY_CANCELLED" | null;
    deadline: string | null;
    cutoffMinutes: number;
  };
  booking: {
    name: string;
    description: string | null;
    startTime: string;
    endTime: string;
    status: string;
    totalPrice: number | null;
    segments: Array<{
      serviceId: number;
      name: string;
      worker: { name: string };
      startTime: string;
      endTime: string;
      price: number | null;
    }>;
  };
};
