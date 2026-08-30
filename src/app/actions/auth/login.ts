"use server";

import { loginSchema, type LoginSchema } from "~/schema/login";
import { signIn } from "~/server/auth";
import {
  guardAuthAttempt,
  LOGIN_THROTTLE,
  resetAttempts,
  throttleMessage,
} from "~/lib/auth/rateLimit";

export const login = async (formData: LoginSchema) => {
  const validatedFields = loginSchema.safeParse({
    email: formData.email,
    password: formData.password,
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Prijava neuspješna. Provjeri unesene podatke.",
    };
  }

  const { email, password } = validatedFields.data;

  const { result: throttle, keys } = await guardAuthAttempt(
    "login",
    email,
    LOGIN_THROTTLE,
  );
  if (!throttle.allowed) {
    return { error: throttleMessage(throttle.retryAfterSeconds) };
  }

  try {
    // NextAuth v5 signals bad credentials by throwing `CredentialsSignin`
    // rather than returning an error, so failure is handled in the catch.
    await signIn("credentials", { redirect: false, email, password });
  } catch {
    return { error: "Pogrešna lozinka ili email" };
  }

  await Promise.all(keys.map(resetAttempts));
  return { success: "Prijava uspješna" };
};
