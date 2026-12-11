import { AutomationPanel } from "~/components/admin/email-settings/AutomationPanel";
import { adminPath } from "~/lib/admin/routes";

export default async function EmailAutomationPage({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  return (
    <AutomationPanel
      // The overlay URL, not the settings page itself: an interception covers
      // the whole subtree of the section that declares the slot, so aiming it
      // at the real page would swallow the sidebar's link to it as well.
      waitlistSettingsHref={adminPath(
        businessSlug,
        locationSlug,
        "postavke/poslovanje/poruke/lista-cekanja",
      )}
    />
  );
}
