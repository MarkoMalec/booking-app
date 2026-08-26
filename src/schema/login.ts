import * as z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

export const loginSchema = z.object({
  email: z.string().email('Unesite pravu email adresu.'),
  password: z
    .string()
    .min(8, { message: 'Lozinka mora sadržavati minimalno 8 znakova.' }),
});

export type LoginSchema = z.infer<typeof loginSchema>;
export const LoginResolver = zodResolver(loginSchema);
