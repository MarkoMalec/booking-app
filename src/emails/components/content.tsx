import * as React from "react";
import { mixHex } from "../../lib/email/design.ts";
import type { EmailTheme } from "../theme.ts";

export function Heading({
  theme,
  children,
}: {
  theme: EmailTheme;
  children: React.ReactNode;
}) {
  const { design, preset } = theme;
  return (
    <h1
      className="sl-heading"
      style={{
        margin: "10px 0 0",
        fontFamily: theme.fontStack,
        fontSize: `${design.headingFontSize}px`,
        fontWeight: preset.headingWeight,
        letterSpacing: preset.headingLetterSpacing,
        lineHeight: 1.22,
        color: design.headingColor,
        textAlign: preset.align,
      }}
    >
      {children}
    </h1>
  );
}

export function Paragraph({
  theme,
  muted,
  children,
}: {
  theme: EmailTheme;
  muted?: boolean;
  children: React.ReactNode;
}) {
  const { design, preset } = theme;
  return (
    <p
      style={{
        margin: "12px 0 0",
        fontFamily: theme.fontStack,
        fontSize: `${design.bodyFontSize}px`,
        lineHeight: 1.65,
        color: muted ? design.mutedTextColor : design.bodyTextColor,
        textAlign: preset.align,
      }}
    >
      {children}
    </p>
  );
}

export function Divider({ theme, spacing }: { theme: EmailTheme; spacing?: number }) {
  const gap = spacing ?? theme.spacing;
  return (
    <div
      style={{
        borderTop: theme.hairline,
        fontSize: "1px",
        lineHeight: "1px",
        marginTop: `${gap}px`,
        marginBottom: `${gap}px`,
      }}
    >
      &nbsp;
    </div>
  );
}

export function SectionLabel({
  theme,
  children,
}: {
  theme: EmailTheme;
  children: React.ReactNode;
}) {
  return (
    <p
      style={{
        margin: "0 0 12px",
        fontFamily: theme.fontStack,
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "1.4px",
        textTransform: "uppercase",
        color: theme.design.mutedTextColor,
        textAlign: theme.preset.align,
      }}
    >
      {children}
    </p>
  );
}

export type DetailEntry = {
  label: string;
  value: string;
  hint?: string | null;
  strong?: boolean;
};

export function DetailList({
  theme,
  entries,
}: {
  theme: EmailTheme;
  entries: DetailEntry[];
}) {
  const visible = entries.filter((entry) => Boolean(entry.value));
  if (visible.length === 0) return null;

  if (theme.preset.details === "GRID") return <DetailGrid theme={theme} entries={visible} />;
  if (theme.preset.details === "PANEL") return <DetailPanel theme={theme} entries={visible} />;
  return <DetailRows theme={theme} entries={visible} />;
}

function DetailRows({
  theme,
  entries,
}: {
  theme: EmailTheme;
  entries: DetailEntry[];
}) {
  const { design } = theme;
  const airy = theme.preset.details === "AIRY";
  const rowPadding = airy ? 16 : 12;

  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{ width: "100%" }}
    >
      <tbody>
        {entries.map((entry, index) => (
          <tr key={entry.label}>
            <td
              style={{
                padding: `${index === 0 ? 0 : rowPadding}px 0 ${rowPadding}px`,
                borderBottom:
                  index === entries.length - 1 ? "none" : theme.hairline,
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
                    <td
                      className="sl-stack"
                      style={{
                        verticalAlign: "top",
                        fontFamily: theme.fontStack,
                        fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                        fontWeight: 500,
                        letterSpacing: "0.4px",
                        textTransform: "uppercase",
                        color: design.mutedTextColor,
                        width: "38%",
                        paddingRight: "12px",
                      }}
                    >
                      {entry.label}
                    </td>
                    <td
                      className="sl-stack sl-stack-gap"
                      align="right"
                      style={{
                        verticalAlign: "top",
                        fontFamily: theme.fontStack,
                        fontSize: `${design.bodyFontSize}px`,
                        fontWeight: entry.strong ? 700 : 600,
                        lineHeight: 1.5,
                        color: entry.strong
                          ? theme.accent
                          : design.headingColor,
                      }}
                    >
                      {entry.value}
                      {entry.hint ? (
                        <span
                          style={{
                            display: "block",
                            marginTop: "3px",
                            fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                            fontWeight: 400,
                            color: design.mutedTextColor,
                          }}
                        >
                          {entry.hint}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DetailPanel({
  theme,
  entries,
}: {
  theme: EmailTheme;
  entries: DetailEntry[];
}) {
  const { design } = theme;
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{
        width: "100%",
        backgroundColor: design.panelBackground,
        borderRadius: `${theme.innerRadius}px`,
      }}
    >
      <tbody>
        <tr>
          <td style={{ padding: `${Math.round(theme.padding * 0.7)}px` }}>
            {entries.map((entry, index) => (
              <div
                key={entry.label}
                style={{
                  marginTop: index === 0 ? 0 : "18px",
                  paddingTop: index === 0 ? 0 : "18px",
                  borderTop:
                    index === 0
                      ? "none"
                      : `1px solid ${mixHex(design.borderColor, design.panelBackground, 0.5)}`,
                  textAlign: "center",
                }}
              >
                <span
                  style={{
                    display: "block",
                    fontFamily: theme.fontStack,
                    fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                    fontWeight: 500,
                    letterSpacing: "0.6px",
                    textTransform: "uppercase",
                    color: design.mutedTextColor,
                  }}
                >
                  {entry.label}
                </span>
                <span
                  style={{
                    display: "block",
                    marginTop: "5px",
                    fontFamily: theme.fontStack,
                    fontSize: `${design.bodyFontSize + 1}px`,
                    fontWeight: entry.strong ? 700 : 600,
                    lineHeight: 1.45,
                    color: entry.strong ? theme.accent : design.headingColor,
                  }}
                >
                  {entry.value}
                </span>
                {entry.hint ? (
                  <span
                    style={{
                      display: "block",
                      marginTop: "3px",
                      fontFamily: theme.fontStack,
                      fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                      color: design.mutedTextColor,
                    }}
                  >
                    {entry.hint}
                  </span>
                ) : null}
              </div>
            ))}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function DetailGrid({
  theme,
  entries,
}: {
  theme: EmailTheme;
  entries: DetailEntry[];
}) {
  const { design } = theme;
  const rows: DetailEntry[][] = [];
  for (let index = 0; index < entries.length; index += 2) {
    rows.push(entries.slice(index, index + 2));
  }

  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{ width: "100%" }}
    >
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={row.map((entry) => entry.label).join("-")}>
            <td style={{ paddingTop: rowIndex === 0 ? 0 : "12px" }}>
              <table
                role="presentation"
                width="100%"
                cellPadding={0}
                cellSpacing={0}
                border={0}
              >
                <tbody>
                  <tr>
                    {row.map((entry, cellIndex) => (
                      <td
                        key={entry.label}
                        className={cellIndex === 0 ? "sl-stack" : "sl-stack sl-stack-gap"}
                        width="50%"
                        style={{
                          width: "50%",
                          verticalAlign: "top",
                          paddingRight: cellIndex === 0 ? "6px" : 0,
                          paddingLeft: cellIndex === 0 ? 0 : "6px",
                        }}
                      >
                        <table
                          role="presentation"
                          width="100%"
                          cellPadding={0}
                          cellSpacing={0}
                          border={0}
                          style={{
                            width: "100%",
                            backgroundColor: design.panelBackground,
                            borderRadius: `${theme.innerRadius}px`,
                          }}
                        >
                          <tbody>
                            <tr>
                              <td style={{ padding: "14px 16px" }}>
                                <span
                                  style={{
                                    display: "block",
                                    fontFamily: theme.fontStack,
                                    fontSize: `${Math.max(10, design.bodyFontSize - 4)}px`,
                                    fontWeight: 600,
                                    letterSpacing: "0.8px",
                                    textTransform: "uppercase",
                                    color: design.mutedTextColor,
                                  }}
                                >
                                  {entry.label}
                                </span>
                                <span
                                  style={{
                                    display: "block",
                                    marginTop: "5px",
                                    fontFamily: theme.fontStack,
                                    fontSize: `${design.bodyFontSize}px`,
                                    fontWeight: entry.strong ? 700 : 600,
                                    lineHeight: 1.45,
                                    color: entry.strong
                                      ? theme.accent
                                      : design.headingColor,
                                  }}
                                >
                                  {entry.value}
                                </span>
                                {entry.hint ? (
                                  <span
                                    style={{
                                      display: "block",
                                      marginTop: "2px",
                                      fontFamily: theme.fontStack,
                                      fontSize: `${Math.max(10, design.bodyFontSize - 4)}px`,
                                      color: design.mutedTextColor,
                                    }}
                                  >
                                    {entry.hint}
                                  </span>
                                ) : null}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    ))}
                    {row.length === 1 ? (
                      <td className="sl-hide-sm" width="50%" style={{ width: "50%" }} />
                    ) : null}
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export type ItineraryItem = {
  serviceName: string;
  workerName: string;
  time: string;
  duration: string;
  price?: string | null;
};

export function Itinerary({
  theme,
  items,
}: {
  theme: EmailTheme;
  items: ItineraryItem[];
}) {
  const { design } = theme;
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{ width: "100%" }}
    >
      <tbody>
        {items.map((item, index) => (
          <tr key={`${item.serviceName}-${item.time}`}>
            <td
              style={{
                padding: `${index === 0 ? 0 : 14}px 0 14px`,
                borderBottom: index === items.length - 1 ? "none" : theme.hairline,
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
                    <td
                      width="72"
                      style={{
                        width: "72px",
                        verticalAlign: "top",
                        paddingRight: "14px",
                        fontFamily: theme.fontStack,
                        fontSize: `${design.bodyFontSize + 1}px`,
                        fontWeight: 700,
                        color: theme.accent,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.time}
                    </td>
                    <td style={{ verticalAlign: "top", textAlign: "left" }}>
                      <span
                        style={{
                          display: "block",
                          fontFamily: theme.fontStack,
                          fontSize: `${design.bodyFontSize}px`,
                          fontWeight: 600,
                          lineHeight: 1.45,
                          color: design.headingColor,
                        }}
                      >
                        {item.serviceName}
                      </span>
                      <span
                        style={{
                          display: "block",
                          marginTop: "3px",
                          fontFamily: theme.fontStack,
                          fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                          color: design.mutedTextColor,
                        }}
                      >
                        {item.workerName} · {item.duration}
                      </span>
                    </td>
                    {item.price ? (
                      <td
                        align="right"
                        style={{
                          verticalAlign: "top",
                          paddingLeft: "12px",
                          fontFamily: theme.fontStack,
                          fontSize: `${design.bodyFontSize}px`,
                          fontWeight: 600,
                          color: design.headingColor,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.price}
                      </td>
                    ) : null}
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Callout({
  theme,
  title,
  children,
  tone = "ACCENT",
}: {
  theme: EmailTheme;
  title?: string;
  children: React.ReactNode;
  tone?: "ACCENT" | "MUTED";
}) {
  const { design } = theme;
  const background =
    tone === "MUTED" ? design.panelBackground : theme.softAccent;
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{
        width: "100%",
        backgroundColor: background,
        borderRadius: `${theme.innerRadius}px`,
        borderLeft: tone === "ACCENT" ? `3px solid ${theme.accent}` : "none",
      }}
    >
      <tbody>
        <tr>
          <td style={{ padding: "16px 18px", textAlign: "left" }}>
            {title ? (
              <span
                style={{
                  display: "block",
                  marginBottom: "4px",
                  fontFamily: theme.fontStack,
                  fontSize: `${Math.max(11, design.bodyFontSize - 3)}px`,
                  fontWeight: 600,
                  letterSpacing: "0.6px",
                  textTransform: "uppercase",
                  color: theme.accent,
                }}
              >
                {title}
              </span>
            ) : null}
            <span
              style={{
                display: "block",
                fontFamily: theme.fontStack,
                fontSize: `${design.bodyFontSize}px`,
                lineHeight: 1.6,
                color: design.bodyTextColor,
              }}
            >
              {children}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/** Old value struck through next to the new one, used by the change e-mail. */
export function ChangeComparison({
  theme,
  beforeLabel,
  before,
  afterLabel,
  after,
}: {
  theme: EmailTheme;
  beforeLabel: string;
  before: string;
  afterLabel: string;
  after: string;
}) {
  const { design } = theme;
  return (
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
          <td
            className="sl-stack"
            width="50%"
            style={{ width: "50%", verticalAlign: "top", paddingRight: "8px" }}
          >
            <span
              style={{
                display: "block",
                fontFamily: theme.fontStack,
                fontSize: `${Math.max(10, design.bodyFontSize - 4)}px`,
                fontWeight: 600,
                letterSpacing: "0.8px",
                textTransform: "uppercase",
                color: design.mutedTextColor,
              }}
            >
              {beforeLabel}
            </span>
            <span
              style={{
                display: "block",
                marginTop: "5px",
                fontFamily: theme.fontStack,
                fontSize: `${design.bodyFontSize}px`,
                fontWeight: 500,
                lineHeight: 1.45,
                color: design.mutedTextColor,
                textDecoration: "line-through",
              }}
            >
              {before}
            </span>
          </td>
          <td
            className="sl-stack sl-stack-gap"
            width="50%"
            style={{ width: "50%", verticalAlign: "top", paddingLeft: "8px" }}
          >
            <span
              style={{
                display: "block",
                fontFamily: theme.fontStack,
                fontSize: `${Math.max(10, design.bodyFontSize - 4)}px`,
                fontWeight: 600,
                letterSpacing: "0.8px",
                textTransform: "uppercase",
                color: theme.accent,
              }}
            >
              {afterLabel}
            </span>
            <span
              style={{
                display: "block",
                marginTop: "5px",
                fontFamily: theme.fontStack,
                fontSize: `${design.bodyFontSize + 1}px`,
                fontWeight: 700,
                lineHeight: 1.45,
                color: design.headingColor,
              }}
            >
              {after}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export function ActionButton({
  theme,
  href,
  children,
  variant = "PRIMARY",
}: {
  theme: EmailTheme;
  href: string;
  children: React.ReactNode;
  variant?: "PRIMARY" | "OUTLINE";
}) {
  const { design } = theme;
  const full = theme.preset.buttonWidth === "FULL";
  const background =
    variant === "PRIMARY" ? design.buttonBackground : design.cardBackground;
  const color =
    variant === "PRIMARY" ? theme.buttonForeground : design.headingColor;

  return (
    <table
      role="presentation"
      width={full ? "100%" : undefined}
      cellPadding={0}
      cellSpacing={0}
      border={0}
      align={theme.preset.align === "center" ? "center" : "left"}
      style={{ width: full ? "100%" : "auto" }}
    >
      <tbody>
        <tr>
          <td
            align="center"
            style={{
              backgroundColor: background,
              borderRadius: `${theme.buttonRadius}px`,
              border:
                variant === "OUTLINE"
                  ? `${Math.max(1, design.borderWidth)}px solid ${design.borderColor}`
                  : "none",
            }}
          >
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "block",
                padding: `${design.buttonPaddingY}px 26px`,
                fontFamily: theme.fontStack,
                fontSize: `${design.bodyFontSize}px`,
                fontWeight: 600,
                lineHeight: 1.2,
                letterSpacing: "0.2px",
                color,
                borderRadius: `${theme.buttonRadius}px`,
                textAlign: "center",
              }}
            >
              {children}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export function ButtonRow({
  theme,
  children,
}: {
  theme: EmailTheme;
  children: React.ReactNode;
}) {
  const buttons = React.Children.toArray(children).filter(Boolean);
  if (buttons.length === 0) return null;
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{ width: "100%" }}
    >
      <tbody>
        {buttons.map((button, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <tr key={index}>
            <td
              align={theme.preset.align === "center" ? "center" : "left"}
              style={{ paddingTop: index === 0 ? 0 : "10px" }}
            >
              {button}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
