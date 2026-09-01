/**
 * Sends one rendered template to a real inbox so it can be checked in Gmail,
 * Outlook and on a phone. Uses fake data — never a real verification token.
 *
 *   npm run emails:send -- --to=me@example.com
 *   npm run emails:send -- --to=me@example.com --name="Ana Kovač"
 *   npm run emails:send -- --to=me@example.com --template=booking-confirmed
 *
 * Sending goes through the same Resend client as production, so RESEND_API_KEY
 * and EMAIL_FROM must be set; APP_URL supplies the absolute image host, because
 * inboxes cannot load a relative asset path.
 */
import { parseArgs } from "node:util";
import { Resend } from "resend";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_TEMPLATE_LABELS,
  EMAIL_TEMPLATE_TYPES,
  type EmailTemplateType,
} from "../src/lib/email/design.ts";
import { bookingEmailPreviewData } from "../src/emails/preview-data.ts";
import { renderBookingEmail } from "../src/emails/render.tsx";
import { renderEmailVerification } from "../src/emails/account-verification.tsx";

const { values } = parseArgs({
  options: {
    to: { type: "string" },
    name: { type: "string" },
    template: { type: "string" },
  },
});

const to = values.to;
if (!to) {
  console.error(
    "Usage: npm run emails:send -- --to=you@example.com [--name=Ana] [--template=<type>]",
  );
  process.exit(1);
}

const template = (values.template ?? "verification").toLowerCase();
const name = values.name ?? "Ana Kovač";
const appUrl = process.env.APP_URL ?? "https://sloth.hr";

function render(): { subject: string; html: string; text: string } {
  if (template === "verification") {
    return renderEmailVerification({
      name,
      url: `${appUrl}/potvrda-racuna?token=test-${Date.now()}`,
      imageUrl: `${appUrl}/assets/sloth-poses/sloth-waving.png`,
    });
  }

  const type = template.replace(/-/g, "_").toUpperCase() as EmailTemplateType;
  if (!EMAIL_TEMPLATE_TYPES.includes(type)) {
    console.error(
      `Unknown template "${template}". Use "verification" or one of: ${EMAIL_TEMPLATE_TYPES.map(
        (entry) => entry.toLowerCase().replace(/_/g, "-"),
      ).join(", ")}`,
    );
    process.exit(1);
  }
  return renderBookingEmail(
    type,
    bookingEmailPreviewData(),
    DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  );
}

const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM;
if (!apiKey || !from) {
  console.error(
    "RESEND_API_KEY and EMAIL_FROM must be set. Run with --env-file=.env (npm run emails:send does).",
  );
  process.exit(1);
}

const { subject, html, text } = render();
const label =
  template === "verification"
    ? "Potvrda e-mail adrese"
    : (EMAIL_TEMPLATE_LABELS[
        template.replace(/-/g, "_").toUpperCase() as EmailTemplateType
      ]?.name ?? template);

const response = await new Resend(apiKey).emails.send({
  from,
  to,
  subject,
  html,
  text,
});

if (response.error) {
  console.error(`Send failed: ${response.error.message}`);
  process.exit(1);
}

console.log(`Sent "${label}" to ${to} (id ${response.data?.id ?? "unknown"}).`);
