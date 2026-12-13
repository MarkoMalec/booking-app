import { AppointmentStatus, WorkerScheduleExceptionType } from "@prisma/client";
import { z } from "zod";
import { CLIENT_NOTES_LIMIT } from "../clients/contracts.ts";
import { publicBusinessSlugSchema } from "../public-booking/contracts.ts";
import { waitlistSettingsSchema } from "../waitlist/settings.ts";
import { ONLINE_BOOKING_SLOT_MODES } from "./slotRanking.ts";
import {
  MINIMUM_ATTENDED_PHASE_MINUTES,
  MINIMUM_UNATTENDED_MINUTES,
  unattendedWindowApplies,
} from "./unattendedWindow.ts";
import { isValidBusinessDate } from "./intervals.ts";

const idSchema = z.coerce.number().int().positive();
const clockSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const scheduleDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isValidBusinessDate, "Date must be a real YYYY-MM-DD date.");
const intervalShape = { startsAt: clockSchema, endsAt: clockSchema };

export const businessProfileSchema = z
  .object({
    businessName: z.string().trim().min(2).max(120),
    businessType: z.enum([
      "NAIL_SALON",
      "BEAUTY_SALON",
      "BARBER_SHOP",
      "HAIR_SALON",
      "SPA",
      "OTHER",
    ]),
    contactEmail: z
      .string()
      .trim()
      .email()
      .max(254)
      .optional()
      .or(z.literal("")),
    contactPhone: z.string().trim().max(30).optional().default(""),
    address: z.string().trim().max(200).optional().default(""),
    legalName: z.string().trim().max(160).optional().default(""),
    oib: z
      .string()
      .trim()
      .regex(/^\d{11}$/, "OIB mora imati 11 znamenki.")
      .optional()
      .or(z.literal("")),
    vatId: z.string().trim().max(40).optional().default(""),
    registeredAddress: z.string().trim().max(240).optional().default(""),
    billingAddress: z.string().trim().max(240).optional().default(""),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/),
  })
  .strict();

export const serviceSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).optional().default(""),
    duration: z.number().int().min(5).max(1440),
    price: z.number().min(0).max(1_000_000),
    categoryId: z.string().uuid().nullable().optional(),
    /// Calendar colour. Optional so a caller that has nothing to say about it
    /// leaves the stored one alone rather than resetting it to a default.
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    /// Minutes of work before the client is left to wait, and how long that
    /// wait lasts. Both null means the service needs the worker throughout.
    unattendedOffsetMinutes: z
      .number()
      .int()
      .min(MINIMUM_ATTENDED_PHASE_MINUTES)
      .max(1440)
      .nullable()
      .optional()
      .default(null),
    unattendedDurationMinutes: z
      .number()
      .int()
      .min(MINIMUM_UNATTENDED_MINUTES)
      .max(1440)
      .nullable()
      .optional()
      .default(null),
    /// Opt-in rewrite of appointments already in the book. Never implied by a
    /// save: freeing part of sixty confirmed visits is the owner's decision.
    applyToFutureAppointments: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((value, context) => {
    const configured =
      value.unattendedOffsetMinutes !== null ||
      value.unattendedDurationMinutes !== null;
    if (!configured) return;
    if (
      value.unattendedOffsetMinutes === null ||
      value.unattendedDurationMinutes === null
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Both parts of the free window must be set together.",
        path: ["unattendedDurationMinutes"],
      });
      return;
    }
    if (
      !unattendedWindowApplies(
        {
          unattendedOffsetMinutes: value.unattendedOffsetMinutes,
          unattendedDurationMinutes: value.unattendedDurationMinutes,
        },
        value.duration,
      )
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "The service must keep at least five minutes of work on each side of the free window.",
        path: ["unattendedDurationMinutes"],
      });
    }
  });

/**
 * Retiring a service is never inferred from a click: the owner has to say so.
 * Restoring one needs no such ceremony, so only the archiving direction carries
 * the acknowledgement.
 */
export const serviceArchiveSchema = z
  .object({
    archived: z.boolean(),
    confirm: z.boolean().optional().default(false),
  })
  .strict()
  .refine((value) => !value.archived || value.confirm, {
    message: "Archiving must be acknowledged.",
    path: ["confirm"],
  });

export const serviceCategorySchema = z
  .object({ name: z.string().trim().min(2).max(80) })
  .strict();

export const workerServicesSchema = z
  .object({
    services: z
      .array(
        z.object({
          serviceId: idSchema,
          enabled: z.boolean(),
          customDuration: z.number().int().min(5).max(1440).nullable(),
          customPrice: z
            .number()
            .min(0)
            .max(1_000_000)
            .nullable()
            .optional()
            .default(null),
          slotIntervalMinutes: z
            .number()
            .int()
            .min(5)
            .max(120)
            .nullable()
            .optional(),
        }),
      )
      .max(500),
  })
  .strict();

export const workerProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().max(30).optional().default(""),
    bio: z.string().trim().max(500).optional().default(""),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    password: z.string().min(8).max(128).optional().or(z.literal("")),
  })
  .strict();

export const createWorkerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(128),
    image: z.string().trim().url().optional().or(z.literal("")),
    locationId: z.string().min(1).optional(),
  })
  .strict();

export const inviteWorkerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    name: z.string().trim().max(100).optional().or(z.literal("")),
    locationId: z.string().min(1).optional(),
  })
  .strict();

export const adminUserCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().max(30).optional().default(""),
    password: z.string().min(8).max(128),
    roleId: idSchema.optional().default(3),
    image: z.string().trim().url().optional().or(z.literal("")),
  })
  .strict();

export const adminUserEditSchema = z
  .object({
    id: z.string().cuid(),
    name: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().email().max(254).optional(),
    password: z.string().max(128).optional(),
    fileUrl: z.string().trim().url().optional().or(z.literal("")),
    image: z.string().trim().url().optional().or(z.literal("")),
    roleId: idSchema.optional(),
    bio: z.string().trim().max(500).optional(),
  })
  .strict();

export const clientSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().max(30).optional().default(""),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    notes: z.string().trim().max(CLIENT_NOTES_LIMIT).optional().default(""),
  })
  .strict()
  .refine((value) => Boolean(value.phone || value.email), {
    message: "Phone or email is required.",
    path: ["phone"],
  });
export const availabilityQuerySchema = z.object({
  businessSlug: publicBusinessSlugSchema.optional(),
  workerId: idSchema,
  serviceId: idSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxSlots: z.coerce.number().int().min(1).max(100).optional(),
  excludeAppointmentId: z.string().cuid().optional(),
  locationId: z.string().trim().min(1).max(128).optional(),
});

const appointmentFields = {
  workerId: idSchema,
  serviceId: idSchema,
  startTime: z.coerce.date(),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  description: z.string().trim().max(160).optional().default(""),
};

export const createAppointmentSchema = z
  .object({
    ...appointmentFields,
    businessSlug: publicBusinessSlugSchema.optional(),
    phone: z.string().trim().min(5).max(30),
  })
  .strict();

export const createAdminAppointmentSchema = z
  .object({
    ...appointmentFields,
    locationId: z.string().trim().min(1).max(128).optional(),
    clientId: z.string().min(1).max(64).optional(),
    phone: z.string().trim().max(30).optional().default(""),
    allowOverlap: z.boolean().optional().default(false),
    overlapReason: z.string().trim().min(1).max(240).optional(),
    clientMutationId: z.string().trim().min(1).max(128).optional(),
    sourceClientId: z.string().trim().min(1).max(128).optional(),
  })
  .strict();

export const modifyAppointmentSchema = createAdminAppointmentSchema.extend({
  id: z.string().cuid(),
  clientId: z.string().min(1).max(64).nullable().optional(),
  endTime: z.coerce.date().optional(),
  status: z.nativeEnum(AppointmentStatus).optional(),
});

const openingHourSchema = z
  .object({
    opensAt: clockSchema,
    closesAt: clockSchema,
    dayOfWeek: z.number().int().min(0).max(6),
    isClosed: z.boolean(),
  })
  .refine((value) => value.isClosed || value.opensAt < value.closesAt, {
    message: "Start time must be before end time.",
    path: ["closesAt"],
  });

const businessSettingsShape = {
  timezone: z.string().trim().min(1).max(100),
  bookingHorizonDays: z.number().int().min(1).max(365),
  minimumLeadMinutes: z.number().int().min(0).max(10080),
  slotIntervalMinutes: z.number().int().min(5).max(120).optional(),
  onlineBookingSlotMode: z.enum(ONLINE_BOOKING_SLOT_MODES),
  multiServiceBookingMode: z.enum([
    "SINGLE_SERVICE",
    "SAME_WORKER",
    "PREFER_SAME_WORKER",
    "ALLOW_DIFFERENT_WORKERS",
  ]),
  maxInterServiceWaitMinutes: z.union([
    z.literal(0),
    z.literal(5),
    z.literal(10),
    z.literal(15),
  ]),
  clientCancellationEnabled: z.boolean(),
  // A week is the outer edge of useful: past that the cutoff stops being a
  // late-cancellation guard and just means "off", which the toggle says.
  clientCancellationCutoffMinutes: z.number().int().min(0).max(10080),
  ...waitlistSettingsSchema.shape,
  openingHours: z.array(openingHourSchema).length(7),
  closures: z
    .array(
      z
        .object({
          startsAt: z.coerce.date(),
          endsAt: z.coerce.date(),
          reason: z.string().trim().max(160).optional(),
        })
        .refine((value) => value.startsAt < value.endsAt, {
          message: "Start time must be before end time.",
          path: ["endsAt"],
        }),
    )
    .max(100),
};

/** Every weekday named exactly once, whenever opening hours are sent at all. */
function checkWholeWeek(
  value: { openingHours?: { dayOfWeek: number }[] },
  context: z.RefinementCtx,
) {
  if (!value.openingHours) return;
  if (new Set(value.openingHours.map((entry) => entry.dayOfWeek)).size !== 7) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Opening hours must contain every weekday exactly once.",
      path: ["openingHours"],
    });
  }
}

export const businessSettingsSchema = z
  .object(businessSettingsShape)
  .superRefine(checkWholeWeek);

/**
 * The same settings, but only the keys the caller actually sent.
 *
 * The location settings screen is a family of pages rather than one long
 * form, so each page saves its own slice. A patch touches nothing it does not
 * mention, which is also what stops two people editing different tabs from
 * overwriting each other's work.
 */
export const businessSettingsPatchSchema = z
  .object(businessSettingsShape)
  .partial()
  .strict()
  .superRefine(checkWholeWeek);

export type BusinessSettingsPatch = z.infer<typeof businessSettingsPatchSchema>;

const workerIntervalSchema = z
  .object({
    ...intervalShape,
    dayOfWeek: z.number().int().min(0).max(6),
    shiftPresetId: idSchema.nullable().optional().default(null),
    effectiveFrom: scheduleDateSchema.nullable().optional().default(null),
    effectiveTo: scheduleDateSchema.nullable().optional().default(null),
    recurrenceKind: z.enum(["WEEKLY", "DAILY"]).default("WEEKLY"),
    recurrenceInterval: z.number().int().min(1).max(365).default(1),
    recurrenceAnchor: scheduleDateSchema.nullable().optional().default(null),
  })
  .superRefine((value, context) => {
    if (value.startsAt >= value.endsAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Start time must be before end time.",
        path: ["endsAt"],
      });
    }
    if (
      value.effectiveFrom &&
      value.effectiveTo &&
      value.effectiveFrom > value.effectiveTo
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Effective start must be before effective end.",
        path: ["effectiveTo"],
      });
    }
    if (value.recurrenceKind === "DAILY" && !value.recurrenceAnchor) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Daily recurrence requires an anchor date.",
        path: ["recurrenceAnchor"],
      });
    }
    if (value.recurrenceKind === "WEEKLY" && value.recurrenceInterval > 52) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Weekly recurrence interval cannot exceed 52 weeks.",
        path: ["recurrenceInterval"],
      });
    }
  });

const workerScheduleExceptionFields = {
  type: z.nativeEnum(WorkerScheduleExceptionType),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  reason: z.string().trim().max(160).optional(),
};

export const workerScheduleExceptionSchema = z
  .object(workerScheduleExceptionFields)
  .refine((value) => value.startsAt < value.endsAt, {
    message: "Start time must be before end time.",
    path: ["endsAt"],
  });

export const workerScheduleExceptionMutationSchema = z
  .object({
    ...workerScheduleExceptionFields,
    workerId: idSchema,
    locationId: z.string().trim().min(1).max(128),
  })
  .strict()
  .refine((value) => value.startsAt < value.endsAt, {
    message: "Start time must be before end time.",
    path: ["endsAt"],
  });

export const workerScheduleSchema = z
  .object({
    shifts: z.array(workerIntervalSchema).max(500).optional(),
    breaks: z
      .array(
        z
          .object({
            ...intervalShape,
            dayOfWeek: z.number().int().min(0).max(6),
            label: z.string().trim().max(80).optional(),
          })
          .refine((value) => value.startsAt < value.endsAt, {
            message: "Start time must be before end time.",
            path: ["endsAt"],
          }),
      )
      .max(28),
    exceptions: z.array(workerScheduleExceptionSchema).max(100),
  })
  .strict();

const shiftPresetShape = z.object({
  name: z.string().trim().min(1).max(80),
  startsAt: clockSchema,
  endsAt: clockSchema,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sortOrder: z.number().int().min(0).max(10_000).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

const startsBeforeEnds = {
  check: (value: { startsAt: string; endsAt: string }) =>
    value.startsAt < value.endsAt,
  options: {
    message: "Start time must be before end time.",
    path: ["endsAt"],
  },
};

export const shiftPresetSchema = shiftPresetShape
  .strict()
  .refine(startsBeforeEnds.check, startsBeforeEnds.options);

/**
 * `syncFutureShifts` carries the preset's *previous* times. Existing future
 * shifts that still match them were generated from this template and are the
 * ones the planner offers to move onto the new times; anything else was edited
 * by hand and is left alone.
 */
export const shiftPresetUpdateSchema = shiftPresetShape
  .extend({
    syncFutureShifts: z
      .object({ startsAt: clockSchema, endsAt: clockSchema })
      .strict()
      .optional(),
  })
  .strict()
  .refine(startsBeforeEnds.check, startsBeforeEnds.options);

export const shiftAssignmentSchema = z
  .object({
    workerIds: z.array(idSchema).min(1).max(50),
    shiftPresetId: idSchema,
    effectiveFrom: scheduleDateSchema,
    effectiveTo: scheduleDateSchema.nullable(),
    recurrenceKind: z.enum(["WEEKLY", "DAILY"]),
    recurrenceInterval: z.number().int().min(1).max(365),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).max(7),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.effectiveTo && value.effectiveFrom > value.effectiveTo) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Effective start must be before effective end.",
        path: ["effectiveTo"],
      });
    }
    if (
      value.effectiveTo &&
      (Date.parse(`${value.effectiveTo}T00:00:00.000Z`) -
        Date.parse(`${value.effectiveFrom}T00:00:00.000Z`)) /
        86_400_000 >
        5 * 366
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A bounded shift plan cannot exceed five years.",
        path: ["effectiveTo"],
      });
    }
    if (new Set(value.workerIds).size !== value.workerIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Workers must be unique.",
        path: ["workerIds"],
      });
    }
    if (new Set(value.daysOfWeek).size !== value.daysOfWeek.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Weekdays must be unique.",
        path: ["daysOfWeek"],
      });
    }
    if (value.recurrenceKind === "WEEKLY" && value.daysOfWeek.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Weekly recurrence requires at least one weekday.",
        path: ["daysOfWeek"],
      });
    }
    if (value.recurrenceKind === "WEEKLY" && value.recurrenceInterval > 52) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Weekly recurrence interval cannot exceed 52 weeks.",
        path: ["recurrenceInterval"],
      });
    }
    if (value.recurrenceKind === "DAILY" && value.daysOfWeek.length > 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Daily recurrence does not use weekdays.",
        path: ["daysOfWeek"],
      });
    }
  });

const shiftBreakDraftSchema = z
  .object({
    startsAt: clockSchema,
    endsAt: clockSchema,
    label: z.string().trim().max(80).optional().default("Pauza"),
  })
  .strict()
  .refine((value) => value.startsAt < value.endsAt, {
    message: "Break start must be before break end.",
    path: ["endsAt"],
  });

export const shiftAssignmentEditSchema = z
  .object({
    occurrenceDate: scheduleDateSchema,
    scope: z.enum(["OCCURRENCE", "FUTURE", "SERIES"]),
    startsAt: clockSchema,
    endsAt: clockSchema,
    note: z.string().trim().max(160).optional().default(""),
    breakMode: z.enum(["INHERIT", "CUSTOM", "NONE"]),
    breaks: z.array(shiftBreakDraftSchema).max(4),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.startsAt >= value.endsAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Shift start must be before shift end.",
        path: ["endsAt"],
      });
    }
    if (value.breakMode === "CUSTOM" && value.breaks.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A custom break mode requires at least one break.",
        path: ["breaks"],
      });
    }
    if (value.breakMode !== "CUSTOM" && value.breaks.length > 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Breaks are only accepted in custom break mode.",
        path: ["breaks"],
      });
    }
    value.breaks.forEach((entry, index) => {
      if (entry.startsAt < value.startsAt || entry.endsAt > value.endsAt) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Breaks must fit inside the shift.",
          path: ["breaks", index],
        });
      }
    });
  });

export const shiftAssignmentDeleteSchema = z
  .object({
    occurrenceDate: scheduleDateSchema,
    scope: z.enum(["OCCURRENCE", "FUTURE", "SERIES"]),
  })
  .strict();

export const bulkShiftDeleteSchema = z
  .object({
    scope: z.enum(["DAY", "WEEK", "MONTH", "YEAR", "FUTURE", "ALL"]),
    referenceDate: scheduleDateSchema,
    workerIds: z.array(idSchema).max(50).default([]),
    keepPresetIds: z.array(idSchema).max(100).default([]),
    dryRun: z.boolean().default(true),
  })
  .strict()
  .superRefine((value, context) => {
    if (new Set(value.workerIds).size !== value.workerIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Workers must be unique.",
        path: ["workerIds"],
      });
    }
    if (new Set(value.keepPresetIds).size !== value.keepPresetIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Presets must be unique.",
        path: ["keepPresetIds"],
      });
    }
  });

export const shiftPlannerRangeSchema = z
  .object({
    from: scheduleDateSchema,
    to: scheduleDateSchema,
  })
  .strict()
  .refine((value) => value.from <= value.to, {
    message: "Start date must be before end date.",
    path: ["to"],
  });
