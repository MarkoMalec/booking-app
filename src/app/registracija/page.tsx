import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "~/components/auth/RegisterForm";
import { auth } from "~/server/auth";

export const metadata: Metadata = {
  title: "Registracija",
  description: "Otvorite besplatan račun i isprobajte sve mogućnosti.",
};

export default async function RegisterPage() {
  const session = await auth();
  if (session?.user) redirect("/admin");
  return <RegisterForm />;
}
