/**
 * Renders every booking e-mail template plus the Sloth account verification
 * e-mail into ./email-preview so the templates
 * can be opened in a browser or forwarded to a real inbox for client testing.
 *
 *   npm run emails:preview
 *   npm run emails:preview -- MILANO      # force one layout for all templates
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_LAYOUTS,
  EMAIL_LAYOUT_LABELS,
  EMAIL_TEMPLATE_LABELS,
  EMAIL_TEMPLATE_TYPES,
  type EmailLayout,
} from "../src/lib/email/design.ts";
import { bookingEmailPreviewData } from "../src/emails/preview-data.ts";
import { renderBookingEmail } from "../src/emails/render.tsx";
import { renderEmailVerification } from "../src/emails/account-verification.tsx";

const forcedLayout = process.argv[2]?.toUpperCase() as EmailLayout | undefined;
if (forcedLayout && !EMAIL_LAYOUTS.includes(forcedLayout)) {
  console.error(
    `Unknown layout "${forcedLayout}". Use one of: ${EMAIL_LAYOUTS.join(", ")}`,
  );
  process.exit(1);
}

const outputDirectory = join(process.cwd(), "email-preview");
mkdirSync(outputDirectory, { recursive: true });

const data = bookingEmailPreviewData();
const written: Array<{ file: string; label: string; subject: string }> = [];

for (const type of EMAIL_TEMPLATE_TYPES) {
  const layouts = forcedLayout ? [forcedLayout] : EMAIL_LAYOUTS;
  for (const layout of layouts) {
    const { subject, html, text } = renderBookingEmail(type, data, {
      ...DEFAULT_EMAIL_TEMPLATE_SETTINGS,
      templates: {
        ...DEFAULT_EMAIL_TEMPLATE_SETTINGS.templates,
        [type]: { layout, includeCalendarLink: true },
      },
    });
    const file = `${type.toLowerCase().replace(/_/g, "-")}--${layout.toLowerCase()}`;
    writeFileSync(join(outputDirectory, `${file}.html`), html, "utf8");
    writeFileSync(join(outputDirectory, `${file}.txt`), text, "utf8");
    written.push({
      file: `${file}.html`,
      label: `${EMAIL_TEMPLATE_LABELS[type].name} · ${EMAIL_LAYOUT_LABELS[layout].name}`,
      subject,
    });
  }
}

const verification = renderEmailVerification({
  name: "Ana Kovač",
  url: "https://app.sloth.hr/potvrda-racuna?token=preview-token",
  // Relative only for the on-disk preview. sendEmailVerification supplies the
  // public absolute URL used by real inboxes.
  imageUrl: "../public/assets/sloth-poses/sloth-waving.png",
});
writeFileSync(
  join(outputDirectory, "email-verification.html"),
  verification.html,
  "utf8",
);
writeFileSync(
  join(outputDirectory, "email-verification.txt"),
  verification.text,
  "utf8",
);
written.unshift({
  file: "email-verification.html",
  label: "Sloth račun · potvrda email adrese",
  subject: verification.subject,
});

writeFileSync(
  join(outputDirectory, "index.html"),
  `<!DOCTYPE html><html lang="hr"><head><meta charset="utf-8"><title>E-mail predlošci</title>
<style>
body{margin:0;background:#F3ECDD;color:#183126;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
h1{margin:0 0 4px;font-size:22px}
header{padding:28px 32px 20px}
.grid{display:grid;gap:24px;grid-template-columns:repeat(auto-fill,minmax(620px,1fr));padding:0 32px 48px}
figure{margin:0}
figcaption{font-weight:600;margin-bottom:2px}
small{display:block;color:#7C8A83;margin-bottom:8px}
iframe{width:100%;height:900px;border:1px solid #D5CABA;border-radius:12px;background:#fff}
</style></head><body>
<header><h1>E-mail predlošci</h1><small>Generirano skriptom npm run emails:preview</small></header>
<div class="grid">
${written
  .map(
    (entry) =>
      `<figure><figcaption>${entry.label}</figcaption><small>${entry.subject}</small><iframe src="./${entry.file}" title="${entry.label}"></iframe></figure>`,
  )
  .join("\n")}
</div></body></html>`,
  "utf8",
);

console.log(`Wrote ${written.length} templates to ${outputDirectory}`);
console.log(`Open ${join(outputDirectory, "index.html")}`);
