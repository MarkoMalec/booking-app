import * as React from "react";
import { EMAIL_WIDTH, type EmailTheme } from "../theme.ts";

/**
 * Table-based building blocks. Every visual rule is inlined because e-mail
 * clients strip stylesheets; the single `<style>` block only carries the
 * mobile media query and an optional web-font import.
 */

function fontImport(fontFamily: EmailTheme["design"]["fontFamily"]) {
  return fontFamily === "POPPINS"
    ? "@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');"
    : "";
}

export function EmailDocument({
  theme,
  title,
  preview,
  children,
}: {
  theme: EmailTheme;
  title: string;
  preview: string;
  children: React.ReactNode;
}) {
  const { design } = theme;
  const css = `
${fontImport(design.fontFamily)}
body { margin:0; padding:0; width:100% !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
table { border-collapse:collapse; }
img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
a { text-decoration:none; }
.sl-shell { width:${EMAIL_WIDTH}px; }
.sl-account-hero { position:relative; overflow:hidden; height:238px; }
.sl-account-copy { position:relative; z-index:2; box-sizing:border-box; width:64%; }
.sl-account-mascot { position:absolute; z-index:1; right:2px; bottom:0; width:300px; transform:translateY(40%); }
@media only screen and (max-width:620px) {
  .sl-shell { width:100% !important; }
  .sl-pad { padding-left:${Math.max(18, Math.round(theme.padding * 0.68))}px !important; padding-right:${Math.max(18, Math.round(theme.padding * 0.68))}px !important; }
  .sl-heading { font-size:${Math.max(20, design.headingFontSize - 5)}px !important; }
  .sl-stack { display:block !important; width:100% !important; }
  .sl-stack-gap { padding-top:14px !important; }
  .sl-hide-sm { display:none !important; }
  .sl-account-hero { height:252px !important; }
  .sl-account-copy { width:100% !important; padding-bottom:34px !important; }
  .sl-account-mascot { width:330px !important; right:-58px !important; opacity:.48 !important; transform:translateY(40%) !important; }
}
@media (prefers-color-scheme: dark) {
  .sl-keep { color-scheme:light only; }
}
`.trim();

  return (
    <html lang="hr">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="x-apple-disable-message-reformatting" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <title>{title}</title>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body
        className="sl-keep"
        style={{
          margin: 0,
          padding: 0,
          backgroundColor: design.pageBackground,
          fontFamily: theme.fontStack,
          color: design.bodyTextColor,
        }}
      >
        <Preheader text={preview} />
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          border={0}
          style={{ backgroundColor: design.pageBackground }}
        >
          <tbody>
            <tr>
              <td
                align="center"
                style={{
                  padding: `${Math.round(theme.spacing * 1.4)}px 16px`,
                  backgroundColor: design.pageBackground,
                }}
              >
                <table
                  role="presentation"
                  className="sl-shell"
                  width={EMAIL_WIDTH}
                  cellPadding={0}
                  cellSpacing={0}
                  border={0}
                  style={{ width: `${EMAIL_WIDTH}px`, maxWidth: "100%" }}
                >
                  <tbody>{children}</tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

function Preheader({ text }: { text: string }) {
  return (
    <div
      style={{
        display: "none",
        overflow: "hidden",
        lineHeight: "1px",
        opacity: 0,
        maxHeight: 0,
        maxWidth: 0,
      }}
    >
      {text}
      <div dangerouslySetInnerHTML={{ __html: "&nbsp;&zwnj;".repeat(60) }} />
    </div>
  );
}

export function Logo({
  theme,
  align = "left",
  wordmark,
  color,
}: {
  theme: EmailTheme;
  align?: "left" | "center";
  /** Shown as a text wordmark while no logo image is configured. */
  wordmark: string;
  color: string;
}) {
  const { design } = theme;
  if (!design.showLogo) return null;
  if (!design.logoUrl) {
    return (
      <div
        style={{
          textAlign: align,
          fontFamily: theme.fontStack,
          fontSize: `${Math.round(design.headingFontSize * 0.62)}px`,
          fontWeight: 700,
          letterSpacing: "-0.4px",
          lineHeight: 1.1,
          color,
        }}
      >
        {wordmark}
      </div>
    );
  }
  return (
    // E-mail clients cannot run next/image; the logo must be a plain <img>.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={design.logoUrl}
      width={design.logoWidth}
      alt=""
      style={{
        display: "block",
        width: `${design.logoWidth}px`,
        maxWidth: "100%",
        height: "auto",
        margin: align === "center" ? "0 auto" : "0",
      }}
    />
  );
}

export function CardShell({
  theme,
  children,
}: {
  theme: EmailTheme;
  children: React.ReactNode;
}) {
  return (
    <tr>
      <td style={{ padding: 0 }}>
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          border={0}
          style={{
            width: "100%",
            backgroundColor: theme.design.cardBackground,
            border: theme.border,
            borderRadius: `${theme.cardRadius}px`,
            overflow: "hidden",
          }}
        >
          <tbody>{children}</tbody>
        </table>
      </td>
    </tr>
  );
}

/** Header variant is chosen by the layout preset, not by the template. */
export function CardHeader({
  theme,
  eyebrow,
  badge,
  wordmark,
}: {
  theme: EmailTheme;
  eyebrow: string;
  badge?: string;
  /** Business name, used when no logo image is configured. */
  wordmark: string;
}) {
  const { design, preset } = theme;
  const style = preset.header;

  if (style === "ACCENT_BAR") {
    return (
      <>
        <tr>
          <td
            style={{
              height: "5px",
              lineHeight: "5px",
              fontSize: "1px",
              backgroundColor: theme.accent,
            }}
          >
            &nbsp;
          </td>
        </tr>
        <tr>
          <td
            className="sl-pad"
            align="center"
            style={{
              padding: `${theme.padding}px ${theme.padding}px 0`,
              backgroundColor: design.cardBackground,
            }}
          >
            <Logo
              theme={theme}
              align="center"
              wordmark={wordmark}
              color={design.headingColor}
            />
            <div style={{ height: design.showLogo ? "16px" : "0" }} />
            <Eyebrow theme={theme} align="center">
              {eyebrow}
            </Eyebrow>
          </td>
        </tr>
      </>
    );
  }

  if (style === "PLAIN") {
    return (
      <tr>
        <td
          className="sl-pad"
          style={{
            padding: `${theme.padding}px ${theme.padding}px 0`,
            backgroundColor: design.cardBackground,
          }}
        >
          <Logo
            theme={theme}
            align="left"
            wordmark={wordmark}
            color={design.headingColor}
          />
          <div style={{ height: design.showLogo ? "22px" : "0" }} />
          <Eyebrow theme={theme}>{eyebrow}</Eyebrow>
        </td>
      </tr>
    );
  }

  const background =
    style === "ACCENT_BLOCK" ? theme.accent : design.headerBackground;
  const foreground =
    style === "ACCENT_BLOCK" ? theme.strongAccentText : theme.headerForeground;

  return (
    <tr>
      <td
        className="sl-pad"
        style={{
          padding: `${Math.round(theme.padding * 0.82)}px ${theme.padding}px`,
          backgroundColor: background,
        }}
      >
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          border={0}
        >
          <tbody>
            <tr>
              <td style={{ verticalAlign: "middle" }}>
                <Logo
                  theme={theme}
                  align="left"
                  wordmark={wordmark}
                  color={foreground}
                />
                <div style={{ height: design.showLogo ? "14px" : "0" }} />
                <span
                  style={{
                    display: "block",
                    fontFamily: theme.fontStack,
                    fontSize: "11px",
                    fontWeight: 600,
                    letterSpacing: "1.6px",
                    textTransform: preset.uppercaseEyebrow
                      ? "uppercase"
                      : "none",
                    color: foreground,
                    opacity: 0.85,
                  }}
                >
                  {eyebrow}
                </span>
              </td>
              {badge ? (
                <td align="right" style={{ verticalAlign: "middle" }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "6px 12px",
                      borderRadius: `${Math.max(4, theme.buttonRadius)}px`,
                      border: `1px solid ${foreground}`,
                      fontFamily: theme.fontStack,
                      fontSize: "11px",
                      fontWeight: 600,
                      letterSpacing: "0.6px",
                      color: foreground,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {badge}
                  </span>
                </td>
              ) : null}
            </tr>
          </tbody>
        </table>
      </td>
    </tr>
  );
}

export function CardBody({
  theme,
  children,
  paddingTop,
}: {
  theme: EmailTheme;
  children: React.ReactNode;
  paddingTop?: number;
}) {
  // PLAIN and ACCENT_BAR headers live inside the card and already added padding.
  const headerAddsPadding =
    theme.preset.header === "PLAIN" || theme.preset.header === "ACCENT_BAR";
  const top = paddingTop ?? (headerAddsPadding ? 4 : theme.padding);
  return (
    <tr>
      <td
        className="sl-pad"
        align={theme.preset.align === "center" ? "center" : "left"}
        style={{
          padding: `${top}px ${theme.padding}px ${theme.padding}px`,
          backgroundColor: theme.design.cardBackground,
        }}
      >
        {children}
      </td>
    </tr>
  );
}

export function Eyebrow({
  theme,
  align,
  children,
}: {
  theme: EmailTheme;
  align?: "left" | "center";
  children: React.ReactNode;
}) {
  return (
    <span
      style={{
        display: "block",
        textAlign: align ?? theme.preset.align,
        fontFamily: theme.fontStack,
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "1.6px",
        textTransform: theme.preset.uppercaseEyebrow ? "uppercase" : "none",
        color: theme.accent,
      }}
    >
      {children}
    </span>
  );
}

export function Footer({
  theme,
  business,
  location,
}: {
  theme: EmailTheme;
  business: {
    name: string;
    contactPhone?: string | null;
    contactEmail?: string | null;
    websiteUrl?: string | null;
  };
  location: { name: string; address?: string | null };
}) {
  const { design } = theme;
  const contacts = [
    location.address,
    business.contactPhone,
    business.contactEmail,
  ].filter((entry): entry is string => Boolean(entry));

  return (
    <tr>
      <td
        className="sl-pad"
        align={theme.preset.align === "center" ? "center" : "left"}
        style={{
          padding: `${Math.round(theme.spacing * 0.9)}px ${theme.padding}px ${Math.round(theme.spacing * 0.4)}px`,
        }}
      >
        <p
          style={{
            margin: "0 0 6px",
            fontFamily: theme.fontStack,
            fontSize: `${Math.max(12, design.bodyFontSize - 2)}px`,
            fontWeight: 600,
            lineHeight: 1.5,
            color: design.headingColor,
          }}
        >
          {business.name}
          {location.name ? ` · ${location.name}` : ""}
        </p>
        {contacts.length > 0 ? (
          <p
            style={{
              margin: "0 0 6px",
              fontFamily: theme.fontStack,
              fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
              lineHeight: 1.7,
              color: design.mutedTextColor,
            }}
          >
            {contacts.join(" · ")}
          </p>
        ) : null}
        {design.footerNote ? (
          <p
            style={{
              margin: "0 0 6px",
              fontFamily: theme.fontStack,
              fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
              lineHeight: 1.7,
              color: design.mutedTextColor,
            }}
          >
            {design.footerNote}
          </p>
        ) : null}
        {business.websiteUrl ? (
          <p style={{ margin: 0 }}>
            <a
              href={business.websiteUrl}
              style={{
                fontFamily: theme.fontStack,
                fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                fontWeight: 600,
                color: theme.accent,
              }}
            >
              {business.websiteUrl.replace(/^https?:\/\//, "")}
            </a>
          </p>
        ) : null}
      </td>
    </tr>
  );
}

export function Spacer({ height }: { height: number }) {
  return (
    <tr>
      <td
        style={{
          height: `${height}px`,
          lineHeight: `${height}px`,
          fontSize: "1px",
        }}
      >
        &nbsp;
      </td>
    </tr>
  );
}
