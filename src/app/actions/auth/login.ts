"use server";

import { LoginSchema, loginSchema } from "~/schema/login";
import { signIn } from "~/server/auth";

export const login = async (formData: LoginSchema) => {
  const email = formData["email"] as string;
  const password = formData["password"] as string;

  const validatedFields = loginSchema.safeParse({
    email: formData.email as string,
    password: formData.password as string,
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Prijava neuspješna. Provjeri unesene podatke.",
    };
  }

  try {
    const result = await signIn("credentials", {
      redirect: false,
      callbackUrl: "/admin",
      email,
      password,
    });

    if (result?.error) {
      console.log('wrong');
      return { error: "Pogrešna lozinka ili email" };
    } else {
      return { success: "Prijava uspješna" };
    }
  } catch {
    return { error: "Prijava neuspješna" };
  }
};
