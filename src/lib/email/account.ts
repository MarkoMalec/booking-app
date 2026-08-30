import { getEmailSender, getResendClient } from "~/lib/email/resend";

/**
 * Platform account e-mail (verification, and later password reset).
 *
 * Deliberately separate from the booking templates in `~/emails`: those carry a
 * business' own branding and are gated by that business' plan, while these come
 * from the platform itself and must still send for a demo account.
 *
 * Never throws — a failed e-mail must not fail registration.
 */

export type AccountEmailResult =
  | { ok: true; id: string | null }
  | { ok: false; reason: "NOT_CONFIGURED" | "SEND_FAILED"; error?: string };

const BRAND = "Sloth";

function shell(heading: string, body: string) {
  return `<!doctype html>
<html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f7f5f2;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5f2;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:100%;background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;">
        <tr><td style="padding:32px 36px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#18181b;">
          <p style="margin:0 0 24px;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#a1a1aa;">${BRAND}</p>
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;">${heading}</h1>
          ${body}
        </td></tr>
      </table>
      <p style="margin:20px 0 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;color:#a1a1aa;">${BRAND} &middot; sustav za online rezervacije</p>
    </td></tr>
  </table>
</body></html>`;
}

function button(url: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;"><tr>
    <td style="background:#18181b;border-radius:10px;">
      <a href="${url}" style="display:inline-block;padding:13px 26px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;">${label}</a>
    </td></tr></table>`;
}

async function send(
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<AccountEmailResult> {
  const client = getResendClient();
  const from = getEmailSender();
  if (!client || !from) {
    console.warn(`Account e-mail "${subject}" not sent: Resend is not configured.`);
    return { ok: false, reason: "NOT_CONFIGURED" };
  }

  try {
    const response = await client.emails.send({ from, to, subject, html, text });
    if (response.error) {
      return { ok: false, reason: "SEND_FAILED", error: response.error.message };
    }
    return { ok: true, id: response.data?.id ?? null };
  } catch (error) {
    return {
      ok: false,
      reason: "SEND_FAILED",
      error: error instanceof Error ? error.message : undefined,
    };
  }
}

export function sendEmailVerification({
  to,
  name,
  url,
}: {
  to: string;
  name: string;
  url: string;
}): Promise<AccountEmailResult> {
  const greeting = name.trim().length ? `Bok ${name.trim()},` : "Bok,";
  const html = shell(
    "Potvrdite svoju email adresu",
    `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3f3f46;">${greeting}</p>
     <p style="margin:0;font-size:15px;line-height:1.6;color:#3f3f46;">Račun je otvoren i možete odmah početi. Potvrdite email adresu kako bismo znali da vas možemo kontaktirati.</p>
     ${button(url, "Potvrdi email adresu")}
     <p style="margin:0;font-size:13px;line-height:1.6;color:#71717a;">Poveznica vrijedi 24 sata. Ako niste otvorili račun, slobodno zanemarite ovu poruku.</p>`,
  );
  const text = `${greeting}\n\nPotvrdite svoju email adresu otvaranjem poveznice:\n${url}\n\nPoveznica vrijedi 24 sata. Ako niste otvorili račun, zanemarite ovu poruku.`;
  return send(to, "Potvrdite svoju email adresu", html, text);
}
