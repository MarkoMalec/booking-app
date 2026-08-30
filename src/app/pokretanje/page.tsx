import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "~/components/onboarding/OnboardingWizard";
import { getOnboardingState } from "~/lib/onboarding/status";
import { auth } from "~/server/auth";

export const metadata: Metadata = {
  title: "Postavljanje poslovanja",
};

export const dynamic = "force-dynamic";

/**
 * The onboarding gate. Reachable only by a signed-in user who has no business
 * yet; anyone with a ready workspace is sent to the dashboard, so the wizard can
 * never be used to create a second business by accident.
 */
export default async function OnboardingPage() {
  const state = await getOnboardingState();

  if (state.status === "ANONYMOUS") redirect("/prijava");
  if (state.status === "READY") redirect("/admin");
  if (state.status === "NEEDS_LOCATION") {
    // The business exists but has no active location. That is a settings
    // problem, not a sign-up one, so it is handled inside the dashboard.
    redirect("/admin");
  }

  const session = await auth();
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] ?? "";

  return <OnboardingWizard ownerName={firstName} />;
}
