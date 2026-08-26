import { z } from "zod";
import { isValidPhoneNumber } from "react-phone-number-input";

const appointmentTimeSchema = z
  .object({
    start: z.date(),
    end: z.date(),
    timeZone: z.string().optional(),
    workerId: z.number().int().positive(),
    recommended: z.boolean().optional(),
    totalPrice: z.number().nonnegative(),
    totalServiceMinutes: z.number().int().positive(),
    totalWaitMinutes: z.number().int().nonnegative(),
    segments: z
      .array(
        z.object({
          serviceId: z.number().int().positive(),
          workerId: z.number().int().positive(),
          start: z.date(),
          end: z.date(),
          duration: z.number().int().positive(),
          price: z.number().nonnegative(),
        }),
      )
      .min(1)
      .max(6),
  })
  .refine((slot) => slot.start < slot.end, {
    message: "Odabrani termin nije ispravan.",
    path: ["end"],
  });

const appointmentFormSchema = z.object({
  name: z.string().min(1, "Ime je obavezno."),
  phone: z
    .string()
    .refine(isValidPhoneNumber, { message: "Unesite tocan broj telefona." }),
  email: z
    .string()
    .email("Unesite ispravnu email adresu.")
    .optional()
    .or(z.literal("")),
  serviceIds: z.array(z.string().nonempty()).min(1).max(6),
  workerId: z.string().min(1),
  date: z.date(),
  time: appointmentTimeSchema,
  description: z
    .string()
    .max(160, { message: "Maksimalna duljina poruke je 160." })
    .optional()
    .or(z.literal("")),
});

export type AppointmentTimeSlot = z.infer<typeof appointmentTimeSchema>;
export { appointmentFormSchema };
