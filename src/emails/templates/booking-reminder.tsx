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
  Divider,
  Heading,
  Paragraph,
  SectionLabel,
} from "../components/content.tsx";
import { createEmailFormatter } from "../format.ts";
import { BookingSummary, DateHero, bookingCalendarUrl } from "../shared.tsx";
import type { EmailTheme } from "../theme.ts";
import type { BookingEmailData } from "../types.ts";

export function bookingReminderSubject(data: BookingEmailData) {
  const formatter = createEmailFormatter(data);
  return `Podsjetnik · ${formatter.shortDate(data.booking.startTime)} u ${formatter.time(data.booking.startTime)} — ${data.business.name}`;
}

export function BookingReminderEmail({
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
      title={bookingReminderSubject(data)}
      preview={`${formatter.date(booking.startTime)} u ${formatter.time(booking.startTime)} · ${location.name}`}
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Podsjetnik na termin"
          badge="Uskoro"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Vaš termin je uskoro</Heading>
          <Paragraph theme={theme}>
            {firstName ? `${firstName}, ` : ""}podsjećamo vas na dolazak u salon{" "}
            {business.name}. Radujemo se što ćemo vas vidjeti.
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
                Promijeni ili otkaži
              </ActionButton>
            ) : null}
          </ButtonRow>

          <Divider theme={theme} />
          <Paragraph theme={theme} muted>
            Ako ne možete doći, javite nam se
            {business.contactPhone ? ` na ${business.contactPhone}` : ""} kako
            bismo termin ponudili nekom drugom.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
