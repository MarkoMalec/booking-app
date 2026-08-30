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
  ChangeComparison,
  Divider,
  Heading,
  Paragraph,
  SectionLabel,
} from "../components/content.tsx";
import { createEmailFormatter } from "../format.ts";
import { BookingSummary, bookingCalendarUrl } from "../shared.tsx";
import type { EmailTheme } from "../theme.ts";
import type { BookingEmailData } from "../types.ts";

export function bookingChangedSubject(data: BookingEmailData) {
  const formatter = createEmailFormatter(data);
  return `Termin je promijenjen · novo vrijeme ${formatter.shortDate(data.booking.startTime)} u ${formatter.time(data.booking.startTime)} — ${data.business.name}`;
}

export function BookingChangedEmail({
  theme,
  data,
}: {
  theme: EmailTheme;
  data: BookingEmailData;
}) {
  const formatter = createEmailFormatter(data);
  const { booking, business, location, previous } = data;
  const firstName = booking.customerName.trim().split(/\s+/)[0] ?? "";

  return (
    <EmailDocument
      theme={theme}
      title={bookingChangedSubject(data)}
      preview={`Novo vrijeme: ${formatter.date(booking.startTime)} u ${formatter.time(booking.startTime)}`}
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Izmjena termina"
          badge="Ažurirano"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Vaš termin ima novo vrijeme</Heading>
          <Paragraph theme={theme}>
            {firstName ? `${firstName}, ` : ""}vaša rezervacija u salonu{" "}
            {business.name} je izmijenjena. Nije potrebna nikakva potvrda —
            samo provjerite nove detalje.
          </Paragraph>

          {previous ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <ChangeComparison
                theme={theme}
                beforeLabel="Prijašnji termin"
                before={`${formatter.shortDate(previous.startTime)} · ${formatter.range(previous.startTime, previous.endTime)}`}
                afterLabel="Novi termin"
                after={`${formatter.shortDate(booking.startTime)} · ${formatter.range(booking.startTime, booking.endTime)}`}
              />
            </>
          ) : null}

          <Divider theme={theme} />
          <SectionLabel theme={theme}>Novi detalji termina</SectionLabel>
          <BookingSummary theme={theme} data={data} formatter={formatter} />

          <div style={{ height: `${theme.spacing}px` }} />
          <ButtonRow theme={theme}>
            {theme.includeCalendarLink ? (
              <ActionButton
                theme={theme}
                href={bookingCalendarUrl(data, formatter)}
              >
                Ažuriraj u Google Kalendaru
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
            Ako vam novi termin ne odgovara, javite nam se
            {business.contactPhone ? ` na ${business.contactPhone}` : ""} i rado
            ćemo pronaći drugi.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
