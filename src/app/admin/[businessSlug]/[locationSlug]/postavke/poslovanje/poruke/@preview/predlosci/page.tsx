import { EmailPreviewPanel } from "~/components/admin/email-settings/EmailPreviewPanel";

/**
 * Named explicitly rather than left to `default.tsx`.
 *
 * On a soft navigation Next keeps a slot's *previously active* state when the
 * new URL does not match anything in it — so arriving here from the automation
 * tab left its timeline on screen and the message preview never appeared until
 * a reload. Every route in this section names its own panel, so the slot
 * always re-resolves.
 */
export default function TemplatesPreviewSlot() {
  return <EmailPreviewPanel />;
}
