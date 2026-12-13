import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const nameField = z
  .string()
  .trim()
  .min(2, { message: "Unesite ime i prezime." })
  .max(120, { message: "Ime je predugačko." });

const passwordField = z
  .string()
  .min(10, { message: "Lozinka mora sadržavati minimalno 10 znakova." })
  .max(200, { message: "Lozinka je predugačka." })
  .regex(/[a-zA-Z]/, { message: "Lozinka mora sadržavati barem jedno slovo." })
  .regex(/[0-9]/, { message: "Lozinka mora sadržavati barem jednu brojku." });

const termsField = z.literal(true, {
  errorMap: () => ({ message: "Morate prihvatiti uvjete korištenja." }),
});

const passwordsMatch = {
  check: (values: { password: string; confirmPassword: string }) =>
    values.password === values.confirmPassword,
  error: { message: "Lozinke se ne podudaraju.", path: ["confirmPassword"] },
};

export const registerSchema = z
  .object({
    name: nameField,
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Unesite ispravnu email adresu.")
      .max(254, { message: "Email adresa je predugačka." }),
    password: passwordField,
    confirmPassword: z.string(),
    acceptedTerms: termsField,
  })
  .refine(passwordsMatch.check, passwordsMatch.error);

export type RegisterSchema = z.infer<typeof registerSchema>;
export const RegisterResolver = zodResolver(registerSchema);

/** An invited worker: the e-mail comes from the invitation. */
export const acceptInvitationSchema = z
  .object({
    name: nameField,
    password: passwordField,
    confirmPassword: z.string(),
    acceptedTerms: termsField,
  })
  .refine(passwordsMatch.check, passwordsMatch.error);

export type AcceptInvitationSchema = z.infer<typeof acceptInvitationSchema>;
export const AcceptInvitationResolver = zodResolver(acceptInvitationSchema);
