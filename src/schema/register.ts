import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { message: "Unesite ime i prezime." })
      .max(120, { message: "Ime je predugačko." }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Unesite ispravnu email adresu.")
      .max(254, { message: "Email adresa je predugačka." }),
    password: z
      .string()
      .min(10, { message: "Lozinka mora sadržavati minimalno 10 znakova." })
      .max(200, { message: "Lozinka je predugačka." })
      .regex(/[a-zA-Z]/, { message: "Lozinka mora sadržavati barem jedno slovo." })
      .regex(/[0-9]/, { message: "Lozinka mora sadržavati barem jednu brojku." }),
    confirmPassword: z.string(),
    acceptedTerms: z.literal(true, {
      errorMap: () => ({ message: "Morate prihvatiti uvjete korištenja." }),
    }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Lozinke se ne podudaraju.",
    path: ["confirmPassword"],
  });

export type RegisterSchema = z.infer<typeof registerSchema>;
export const RegisterResolver = zodResolver(registerSchema);
