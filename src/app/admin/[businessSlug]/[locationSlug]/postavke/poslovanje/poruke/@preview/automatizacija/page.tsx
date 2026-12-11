import { AutomationTimeline } from "~/components/admin/email-settings/AutomationTimeline";

/**
 * On the automation page the useful companion is not a rendered message but
 * the sequence a client will actually receive.
 */
export default function AutomationPreviewSlot() {
  return <AutomationTimeline />;
}
