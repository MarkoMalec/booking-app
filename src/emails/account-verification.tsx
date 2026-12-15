import * as React from "react";
// `react-dom/server.browser` is allowed in the Next.js app-router module graph.
import { renderToStaticMarkup } from "react-dom/server.browser";
import { DEFAULT_EMAIL_DESIGN } from "../lib/email/design.ts";
import { ActionButton } from "./components/content.tsx";
import {
  CardBody,
  CardShell,
  EmailDocument,
  Spacer,
} from "./components/layout.tsx";
import { resolveEmailTheme, type EmailTheme } from "./theme.ts";

const SUBJECT = "Potvrdite svoju email adresu";

const ACCOUNT_EMAIL_DESIGN = {
  ...DEFAULT_EMAIL_DESIGN,
  buttonBackground: "#D86F3D",
  buttonRadius: 12,
  panelBackground: "#E7EDE8",
  footerNote: "Sustav za online rezervacije koji radi u vašem ritmu.",
};

const ACCOUNT_EMAIL_THEME = resolveEmailTheme(
  ACCOUNT_EMAIL_DESIGN,
  { layout: "NEW_YORK", includeCalendarLink: false },
  "POSITIVE",
);

export type EmailVerificationData = {
  name: string;
  url: string;
  /** Must be absolute when the rendered HTML is sent to an inbox. */
  imageUrl?: string;
};

/** The words of a Sloth account e-mail; the design is shared. */
type AccountEmailCopy = {
  subject: string;
  preview: string;
  eyebrow: string;
  heading: string;
  lede: string;
  body: string;
  button: string;
  note: string;
  noteDetail: string;
  footer: string;
};

const VERIFICATION_COPY: AccountEmailCopy = {
  subject: SUBJECT,
  preview: "Potvrdite email adresu i dovršite postavljanje svog Sloth računa.",
  eyebrow: "Dobro došli u Sloth",
  heading: "Još samo jedan klik.",
  lede: "Potvrdite adresu i znat ćemo da važne obavijesti stižu na pravo mjesto.",
  body: "Vaš račun je spreman i možete odmah početi. Kliknite na gumb kako biste potvrdili da je ova email adresa zaista vaša.",
  button: "Potvrdi email adresu",
  note: "Poveznica vrijedi 24 sata.",
  noteDetail: "Ako niste otvorili račun, ovu poruku možete mirno zanemariti.",
  footer: "Ova poruka poslana je jer je ovom adresom otvoren Sloth račun.",
};

function VerificationHero({
  theme,
  imageUrl,
  copy,
}: {
  theme: EmailTheme;
  imageUrl?: string;
  copy: AccountEmailCopy;
}) {
  return (
    <tr>
      <td
        style={{
          padding: "8px",
          backgroundColor: theme.design.cardBackground,
        }}
      >
        {/* Two columns instead of absolute positioning: Gmail drops
            `position`, which would push the mascot out of the hero. */}
        <table
          role="presentation"
          className="sl-account-hero"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          border={0}
          style={{
            width: "100%",
            borderRadius: "12px",
            backgroundColor: "#183126",
          }}
        >
          <tbody>
            <tr>
              <td
                className="sl-account-copy"
                width={imageUrl ? "60%" : "100%"}
                style={{
                  verticalAlign: "top",
                  boxSizing: "border-box",
                  width: imageUrl ? "60%" : "100%",
                  padding: "25px 6px 30px 32px",
                }}
              >
                <span
                  style={{
                    fontFamily: theme.fontStack,
                    fontSize: "25px",
                    fontWeight: 700,
                    letterSpacing: "-1px",
                    color: "#F3ECDD",
                  }}
                >
                  sloth<span style={{ color: "#D86F3D" }}>.</span>
                </span>
                <span
                  style={{
                    display: "block",
                    marginTop: "36px",
                    marginBottom: "10px",
                    fontFamily: theme.fontStack,
                    fontSize: "11px",
                    fontWeight: 600,
                    letterSpacing: "1.8px",
                    textTransform: "uppercase",
                    color: "#D86F3D",
                  }}
                >
                  {copy.eyebrow}
                </span>
                <h1
                  className="sl-heading"
                  style={{
                    margin: 0,
                    fontFamily: theme.fontStack,
                    fontSize: "30px",
                    fontWeight: 600,
                    letterSpacing: "-0.7px",
                    lineHeight: 1.16,
                    color: "#F3ECDD",
                  }}
                >
                  {copy.heading}
                </h1>
                <p
                  className="sl-account-lede"
                  style={{
                    margin: "12px 0 0",
                    fontFamily: theme.fontStack,
                    fontSize: "14px",
                    lineHeight: 1.55,
                    color: "#B8CAC2",
                  }}
                >
                  {copy.lede}
                </p>
              </td>
              {imageUrl ? (
                <td
                  className="sl-account-mascot-cell"
                  width="40%"
                  align="right"
                  style={{
                    verticalAlign: "bottom",
                    width: "40%",
                    padding: 0,
                    fontSize: "0",
                    lineHeight: "0",
                  }}
                >
                  {/* E-mail clients require a plain image element. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="sl-account-mascot"
                    src={imageUrl}
                    width="210"
                    alt="Sloth maskota maše"
                    style={{
                      display: "block",
                      width: "100%",
                      maxWidth: "210px",
                      height: "auto",
                      marginLeft: "auto",
                    }}
                  />
                </td>
              ) : null}
            </tr>
          </tbody>
        </table>
      </td>
    </tr>
  );
}

function AccountFooter({
  theme,
  copy,
}: {
  theme: EmailTheme;
  copy: AccountEmailCopy;
}) {
  return (
    <tr>
      <td
        className="sl-pad"
        align="center"
        style={{ padding: "17px 28px 4px" }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: theme.fontStack,
            fontSize: "12px",
            lineHeight: 1.7,
            color: "#7C8A83",
          }}
        >
          <span style={{ fontWeight: 700, color: "#183126" }}>sloth.</span>
          {" · "}
          sustav za online rezervacije
        </p>
        <p
          style={{
            margin: "3px 0 0",
            fontFamily: theme.fontStack,
            fontSize: "11px",
            lineHeight: 1.6,
            color: "#9AA69F",
          }}
        >
          {copy.footer}
        </p>
      </td>
    </tr>
  );
}

export function EmailVerificationEmail(data: EmailVerificationData) {
  return <AccountEmail {...data} copy={VERIFICATION_COPY} />;
}

function AccountEmail({
  name,
  url,
  code,
  imageUrl,
  copy,
}: Omit<EmailVerificationData, "url"> & {
  copy: AccountEmailCopy;
  /** A link e-mail shows a button; a code e-mail shows the code instead. */
  url?: string;
  code?: string;
}) {
  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const greeting = firstName ? `Bok ${firstName},` : "Bok,";
  const theme = ACCOUNT_EMAIL_THEME;

  return (
    <EmailDocument
      theme={theme}
      title={copy.subject}
      preview={copy.preview}
    >
      <CardShell theme={theme}>
        <VerificationHero theme={theme} imageUrl={imageUrl} copy={copy} />
        <CardBody theme={theme}>
          <p
            style={{
              margin: 0,
              fontFamily: theme.fontStack,
              fontSize: "16px",
              fontWeight: 600,
              lineHeight: 1.6,
              color: "#183126",
            }}
          >
            {greeting}
          </p>
          <p
            style={{
              margin: "8px 0 0",
              fontFamily: theme.fontStack,
              fontSize: "15px",
              lineHeight: 1.7,
              color: "#3E5248",
            }}
          >
            {copy.body}
          </p>

          <table
            role="presentation"
            width="100%"
            cellPadding={0}
            cellSpacing={0}
            border={0}
            style={{ width: "100%" }}
          >
            <tbody>
              <tr>
                <td style={{ padding: "25px 0" }}>
                  {code ? (
                    <span
                      style={{
                        display: "block",
                        fontFamily: "'SF Mono', Menlo, Consolas, monospace",
                        fontSize: "34px",
                        fontWeight: 700,
                        letterSpacing: "10px",
                        textAlign: "center",
                        color: "#183126",
                        backgroundColor: "#F3ECDD",
                        borderRadius: "12px",
                        padding: "18px 0",
                      }}
                    >
                      {code}
                    </span>
                  ) : (
                    <ActionButton theme={theme} href={url ?? "#"}>
                      {copy.button}
                    </ActionButton>
                  )}
                </td>
              </tr>
            </tbody>
          </table>

          <table
            role="presentation"
            width="100%"
            cellPadding={0}
            cellSpacing={0}
            border={0}
            style={{
              width: "100%",
              backgroundColor: "#E7EDE8",
              borderRadius: "12px",
              borderLeft: "3px solid #9AB9AE",
            }}
          >
            <tbody>
              <tr>
                <td style={{ padding: "15px 17px" }}>
                  <span
                    style={{
                      display: "block",
                      fontFamily: theme.fontStack,
                      fontSize: "12px",
                      fontWeight: 600,
                      lineHeight: 1.5,
                      color: "#183126",
                    }}
                  >
                    {copy.note}
                  </span>
                  <span
                    style={{
                      display: "block",
                      marginTop: "3px",
                      fontFamily: theme.fontStack,
                      fontSize: "12px",
                      lineHeight: 1.6,
                      color: "#5C7066",
                    }}
                  >
                    {copy.noteDetail}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

          {url && (
            <p
              style={{
                margin: "22px 0 0",
                fontFamily: theme.fontStack,
                fontSize: "11px",
                lineHeight: 1.65,
                color: "#7C8A83",
              }}
            >
              Gumb ne radi? Kopirajte ovu poveznicu u preglednik:
              <br />
              <a
                href={url}
                style={{ color: "#D86F3D", wordBreak: "break-all" }}
              >
                {url}
              </a>
            </p>
          )}
        </CardBody>
      </CardShell>
      <Spacer height={3} />
      <AccountFooter theme={theme} copy={copy} />
    </EmailDocument>
  );
}

export function renderEmailVerification(data: EmailVerificationData): {
  subject: string;
  html: string;
  text: string;
} {
  const firstName = data.name.trim().split(/\s+/)[0] ?? "";
  const greeting = firstName ? `Bok ${firstName},` : "Bok,";

  return {
    subject: SUBJECT,
    html: `<!DOCTYPE html>${renderToStaticMarkup(
      <EmailVerificationEmail {...data} />,
    )}`,
    text: [
      greeting,
      "",
      "Vaš Sloth račun je spreman. Potvrdite svoju email adresu otvaranjem poveznice:",
      data.url,
      "",
      "Poveznica vrijedi 24 sata.",
      "Ako niste otvorili račun, ovu poruku možete zanemariti.",
      "",
      "Sloth · sustav za online rezervacije",
    ].join("\n"),
  };
}

export type WorkerInvitationEmailData = {
  url: string;
  imageUrl?: string;
  /** Pre-filled by the inviter; may be empty. */
  name: string;
  inviter: string;
  businessName: string;
  locationName: string;
};

export function renderWorkerInvitation(data: WorkerInvitationEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const copy: AccountEmailCopy = {
    subject: `Pozivnica za tim: ${data.businessName}`,
    preview: `${data.inviter} vas poziva da se pridružite timu ${data.businessName}.`,
    eyebrow: "Pozivnica za tim",
    heading: `Pridružite se timu ${data.businessName}.`,
    lede: `Lokacija: ${data.locationName}`,
    body: `${data.inviter} vas poziva da se pridružite timu ${data.businessName} u Slothu. Postavite lozinku i odmah ćete vidjeti svoj raspored i termine.`,
    button: "Prihvati pozivnicu",
    note: "Pozivnica vrijedi 7 dana i može se iskoristiti jednom.",
    noteDetail: "Ako ne očekujete ovu pozivnicu, poruku možete mirno zanemariti.",
    footer: "Ova poruka poslana je jer vas je netko pozvao u svoj tim u Slothu.",
  };
  const firstName = data.name.trim().split(/\s+/)[0] ?? "";

  return {
    subject: copy.subject,
    html: `<!DOCTYPE html>${renderToStaticMarkup(
      <AccountEmail
        name={data.name}
        url={data.url}
        imageUrl={data.imageUrl}
        copy={copy}
      />,
    )}`,
    text: [
      firstName ? `Bok ${firstName},` : "Bok,",
      "",
      copy.body,
      "",
      "Prihvatite pozivnicu otvaranjem poveznice:",
      data.url,
      "",
      copy.note,
      copy.noteDetail,
      "",
      "Sloth · sustav za online rezervacije",
    ].join("\n"),
  };
}

/** The six-digit sign-in code (two-step sign-in, and confirming the e-mail method). */
export function renderTwoFactorCode(data: { name: string; code: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const copy: AccountEmailCopy = {
    subject: `${data.code} je vaš Sloth kod za prijavu`,
    preview: "Upišite ovaj kod kako biste dovršili prijavu.",
    eyebrow: "Kod za prijavu",
    heading: "Evo vašeg koda.",
    lede: "Upišite ga u Sloth kako biste dovršili prijavu.",
    body: "Netko (nadamo se vi) prijavljuje se u vaš Sloth račun. Upišite ovaj kod:",
    button: "",
    note: "Kod vrijedi 10 minuta i može se iskoristiti jednom.",
    noteDetail:
      "Niste se vi prijavljivali? Netko zna vašu lozinku: promijenite je u postavkama računa. Bez ovog koda ne može ući.",
    footer: "Ova poruka poslana je jer je za vaš Sloth račun zatražen kod.",
  };
  const firstName = data.name.trim().split(/\s+/)[0] ?? "";

  return {
    subject: copy.subject,
    html: `<!DOCTYPE html>${renderToStaticMarkup(
      <AccountEmail name={data.name} code={data.code} copy={copy} />,
    )}`,
    text: [
      firstName ? `Bok ${firstName},` : "Bok,",
      "",
      `Vaš kod za prijavu: ${data.code}`,
      "",
      copy.note,
      copy.noteDetail,
      "",
      "Sloth · sustav za online rezervacije",
    ].join("\n"),
  };
}
