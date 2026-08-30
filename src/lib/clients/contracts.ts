import { z } from "zod";

/**
 * Notes survive a merge by being appended to each other, so the ceiling has to
 * hold several profiles' worth. It is shared with the edit form: a merged
 * profile that could not be saved again afterwards would be a trap.
 */
export const CLIENT_NOTES_LIMIT = 4000;

const clientIdSchema = z.string().cuid();

export const clientMergeSchema = z
  .object({
    /** The profile that keeps the history. Must be one of `clientIds`. */
    survivorId: clientIdSchema,
    /** Every selected profile, survivor included. */
    clientIds: z.array(clientIdSchema).min(2).max(20),
    /** False archives the duplicates without moving their history off them. */
    moveHistory: z.boolean(),
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().max(30).optional().default(""),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    notes: z.string().trim().max(CLIENT_NOTES_LIMIT).optional().default(""),
  })
  .strict()
  .refine((value) => value.clientIds.includes(value.survivorId), {
    message: "The surviving client must be one of the selected clients.",
    path: ["survivorId"],
  })
  .refine((value) => new Set(value.clientIds).size === value.clientIds.length, {
    message: "The same client cannot be selected twice.",
    path: ["clientIds"],
  })
  .refine((value) => Boolean(value.phone || value.email), {
    message: "Phone or email is required.",
    path: ["phone"],
  });

export const clientBulkDeleteSchema = z
  .object({
    clientIds: z.array(clientIdSchema).min(1).max(100),
  })
  .strict()
  .refine((value) => new Set(value.clientIds).size === value.clientIds.length, {
    message: "The same client cannot be selected twice.",
    path: ["clientIds"],
  });

/** `?ids=a,b,c` -- the merge preview is a read, so it takes a query string. */
export const clientIdListSchema = z
  .string()
  .transform((value) => value.split(",").map((id) => id.trim()))
  .pipe(z.array(clientIdSchema).min(2).max(20));
