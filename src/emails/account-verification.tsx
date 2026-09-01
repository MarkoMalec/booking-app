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

function VerificationHero({
  theme,
  imageUrl,
}: {
  theme: EmailTheme;
  imageUrl?: string;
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
                  Dobro došli u Sloth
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
                  Još samo jedan klik.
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
                  Potvrdite adresu i znat ćemo da važne obavijesti stižu na
                  pravo mjesto.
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

function AccountFooter({ theme }: { theme: EmailTheme }) {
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
          Ova poruka poslana je jer je ovom adresom otvoren Sloth račun.
        </p>
      </td>
    </tr>
  );
}

export function EmailVerificationEmail({
  name,
  url,
  imageUrl,
}: EmailVerificationData) {
  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const greeting = firstName ? `Bok ${firstName},` : "Bok,";
  const theme = ACCOUNT_EMAIL_THEME;

  return (
    <EmailDocument
      theme={theme}
      title={SUBJECT}
      preview="Potvrdite email adresu i dovršite postavljanje svog Sloth računa."
    >
      <CardShell theme={theme}>
        <VerificationHero theme={theme} imageUrl={imageUrl} />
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
            Vaš račun je spreman i možete odmah početi. Kliknite na gumb kako
            biste potvrdili da je ova email adresa zaista vaša.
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
                  <ActionButton theme={theme} href={url}>
                    Potvrdi email adresu
                  </ActionButton>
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
                    Poveznica vrijedi 24 sata.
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
                    Ako niste otvorili račun, ovu poruku možete mirno
                    zanemariti.
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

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
            <a href={url} style={{ color: "#D86F3D", wordBreak: "break-all" }}>
              {url}
            </a>
          </p>
        </CardBody>
      </CardShell>
      <Spacer height={3} />
      <AccountFooter theme={theme} />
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
