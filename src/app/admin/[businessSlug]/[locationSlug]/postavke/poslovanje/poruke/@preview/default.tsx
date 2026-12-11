import { EmailPreviewPanel } from "~/components/admin/email-settings/EmailPreviewPanel";

/** Every route in this section that does not name its own panel gets this. */
export default function PreviewSlot() {
  return <EmailPreviewPanel />;
}
