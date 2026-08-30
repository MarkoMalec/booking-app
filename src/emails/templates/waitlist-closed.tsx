import * as React from "react";
import {
  CardBody,
  CardHeader,
  CardShell,
  EmailDocument,
  Footer,
  Spacer,
} from "../components/layout.tsx";
import {
  ActionButton,
  ButtonRow,
  Callout,
  Divider,
  Heading,
  Paragraph,
  SectionLabel,
} from "../components/content.tsx";
import { createEmailFormatter } from "../format.ts";
import { WaitlistRequestSummary } from "../shared.tsx";
import type { EmailTheme } from "../theme.ts";
import type { BookingEmailData } from "../types.ts";

export function waitlistClosedSubject(data: BookingEmailData) {
  return `Prijava na listu čekanja je zatvorena — ${data.business.name}`;
}

export function WaitlistClosedEmail({
  theme,
  data,
}: {
  theme: EmailTheme;
  data: BookingEmailData;
}) {
  const formatter = createEmailFormatter(data);
  const { booking, business, location, waitlist } = data;
  const firstName = booking.customerName.trim().split(/\s+/)[0] ?? "";

  return (
    <EmailDocument
      theme={theme}
      title={waitlistClosedSubject(data)}
      preview="Vaša prijava na listu čekanja više nije aktivna."
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Lista čekanja"
          badge="Zatvoreno"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Prijava više nije aktivna</Heading>
          <Paragraph theme={theme}>
            {firstName ? `${firstName}, ` : ""}vaša prijava na listu čekanja u
            salonu {business.name} zatvorena je i više vam nećemo slati
            obavijesti o oslobođenim terminima.
          </Paragraph>

          {waitlist?.closedReason ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <Callout theme={theme} title="Razlog" tone="MUTED">
                {waitlist.closedReason}
              </Callout>
            </>
          ) : null}

          <Divider theme={theme} />
          <SectionLabel theme={theme}>Što ste tražili</SectionLabel>
          <WaitlistRequestSummary
            theme={theme}
            data={data}
            formatter={formatter}
          />

          {data.rebookUrl ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <ButtonRow theme={theme}>
                <ActionButton theme={theme} href={data.rebookUrl}>
                  Pogledaj slobodne termine
                </ActionButton>
              </ButtonRow>
            </>
          ) : null}

          <Divider theme={theme} />
          <Paragraph theme={theme} muted>
            Slobodno se prijavite ponovno za neko drugo razdoblje
            {business.contactPhone ? ` ili nas nazovite na ${business.contactPhone}` : ""}.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
