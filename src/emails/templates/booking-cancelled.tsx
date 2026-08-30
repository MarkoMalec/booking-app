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
import { BookingSummary } from "../shared.tsx";
import type { EmailTheme } from "../theme.ts";
import type { BookingEmailData } from "../types.ts";

export function bookingCancelledSubject(data: BookingEmailData) {
  const formatter = createEmailFormatter(data);
  return `Termin otkazan · ${formatter.shortDate(data.booking.startTime)} u ${formatter.time(data.booking.startTime)} — ${data.business.name}`;
}

export function BookingCancelledEmail({
  theme,
  data,
}: {
  theme: EmailTheme;
  data: BookingEmailData;
}) {
  const formatter = createEmailFormatter(data);
  const { booking, business, location } = data;
  const firstName = booking.customerName.trim().split(/\s+/)[0] ?? "";

  return (
    <EmailDocument
      theme={theme}
      title={bookingCancelledSubject(data)}
      preview={`Otkazan termin ${formatter.date(booking.startTime)} u ${formatter.time(booking.startTime)}`}
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Rezervacija otkazana"
          badge="Otkazano"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Termin je otkazan</Heading>
          <Paragraph theme={theme}>
            {firstName ? `${firstName}, ` : ""}vaš termin u salonu{" "}
            {business.name} više nije rezerviran. Žao nam je što se nećemo
            vidjeti — rado ćemo vam pronaći novi termin kad god vam odgovara.
          </Paragraph>

          {data.cancellationReason ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <Callout theme={theme} title="Razlog otkazivanja" tone="MUTED">
                {data.cancellationReason}
              </Callout>
            </>
          ) : null}

          <Divider theme={theme} />
          <SectionLabel theme={theme}>Otkazani termin</SectionLabel>
          <BookingSummary
            theme={theme}
            data={data}
            formatter={formatter}
            includePrice={false}
          />

          {theme.includeCalendarLink ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <Callout theme={theme} title="Vaš kalendar">
                Ako ste termin spremili u kalendar, slobodno ga obrišite — mjesto
                je oslobođeno.
              </Callout>
            </>
          ) : null}

          {data.rebookUrl ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <ButtonRow theme={theme}>
                <ActionButton theme={theme} href={data.rebookUrl}>
                  Rezerviraj novi termin
                </ActionButton>
              </ButtonRow>
            </>
          ) : null}

          <Divider theme={theme} />
          <Paragraph theme={theme} muted>
            Ako otkazivanje niste zatražili vi, javite nam se
            {business.contactPhone ? ` na ${business.contactPhone}` : ""} i
            provjerit ćemo što se dogodilo.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
