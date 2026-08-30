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
import { BookingSummary, DateHero, bookingCalendarUrl } from "../shared.tsx";
import type { EmailTheme } from "../theme.ts";
import type { BookingEmailData } from "../types.ts";

export function bookingConfirmedSubject(data: BookingEmailData) {
  const formatter = createEmailFormatter(data);
  return `Termin potvrđen · ${formatter.shortDate(data.booking.startTime)} u ${formatter.time(data.booking.startTime)} — ${data.business.name}`;
}

export function BookingConfirmedEmail({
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
      title={bookingConfirmedSubject(data)}
      preview={`${formatter.date(booking.startTime)} u ${formatter.time(booking.startTime)} · ${location.name}`}
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Rezervacija potvrđena"
          badge="Potvrđeno"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Vidimo se, {firstName}!</Heading>
          <Paragraph theme={theme}>
            Vaš termin u salonu {business.name} je potvrđen. Ispod su svi
            detalji — sačuvajte ovu poruku za svaki slučaj.
          </Paragraph>

          <div style={{ height: `${theme.spacing}px` }} />
          <DateHero
            theme={theme}
            secondary={formatter.date(booking.startTime)}
            primary={formatter.range(booking.startTime, booking.endTime)}
          />

          <Divider theme={theme} />
          <SectionLabel theme={theme}>Detalji termina</SectionLabel>
          <BookingSummary theme={theme} data={data} formatter={formatter} />

          {booking.note ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <Callout theme={theme} title="Vaša napomena" tone="MUTED">
                {booking.note}
              </Callout>
            </>
          ) : null}

          <div style={{ height: `${theme.spacing}px` }} />
          <ButtonRow theme={theme}>
            {theme.includeCalendarLink ? (
              <ActionButton
                theme={theme}
                href={bookingCalendarUrl(data, formatter)}
              >
                Dodaj u Google Kalendar
              </ActionButton>
            ) : null}
            {data.manageUrl ? (
              <ActionButton
                theme={theme}
                href={data.manageUrl}
                variant="OUTLINE"
              >
                Pregledaj rezervaciju
              </ActionButton>
            ) : null}
          </ButtonRow>

          <Divider theme={theme} />
          <Paragraph theme={theme} muted>
            Molimo dođite nekoliko minuta ranije. Ako trebate promijeniti ili
            otkazati termin, javite nam se
            {business.contactPhone ? ` na ${business.contactPhone}` : ""} što
            prije.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
