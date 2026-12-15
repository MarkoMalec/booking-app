import * as z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Unesite pravu email adresu.'),
  password: z
    .string()
    .min(8, { message: 'Lozinka mora sadržavati minimalno 8 znakova.' })
    .max(200),
  remember: z.boolean(),
});

export type LoginSchema = z.infer<typeof loginSchema>;
export const LoginResolver = zodResolver(loginSchema);

export const CODE_PATTERN = /^\d{6}$/;
/** A new e-mailed code may be asked for this long after the last one. */
export const EMAIL_RESEND_SECONDS = 30;

/** One six-digit code, from the app or from an e-mail. */
export const codeSchema = z.object({
  method: z.enum(['app', 'email']),
  code: z.string().regex(CODE_PATTERN),
});
