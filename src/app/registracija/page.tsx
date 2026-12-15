import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "~/components/auth/RegisterForm";
import { getOnboardingState } from "~/lib/onboarding/status";

export const metadata: Metadata = {
  title: "Registracija",
  description: "Otvorite besplatan račun i isprobajte sve mogućnosti.",
};

export default async function RegisterPage() {
  // Only accounts with a workspace are sent on. A brand-new account stays:
  // signing in re-renders this page, and the form still has the two-step
  // offer to show before onboarding.
  const state = await getOnboardingState();
  if (state.status === "READY" || state.status === "NEEDS_LOCATION") {
    redirect("/admin");
  }
  return <RegisterForm />;
}
