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
import { BookingSummary, DateHero } from "../shared.tsx";
import type { EmailTheme } from "../theme.ts";
import type { BookingEmailData } from "../types.ts";

export function waitlistOfferSubject(data: BookingEmailData) {
  const formatter = createEmailFormatter(data);
  return `Oslobodio se termin · ${formatter.shortDate(data.booking.startTime)} u ${formatter.time(data.booking.startTime)} — ${data.business.name}`;
}

export function WaitlistOfferEmail({
  theme,
  data,
}: {
  theme: EmailTheme;
  data: BookingEmailData;
}) {
  const formatter = createEmailFormatter(data);
  const { booking, business, location, waitlist } = data;
  const firstName = booking.customerName.trim().split(/\s+/)[0] ?? "";
  const deadline = waitlist?.respondBy
    ? formatter.dateTime(waitlist.respondBy)
    : null;

  return (
    <EmailDocument
      theme={theme}
      title={waitlistOfferSubject(data)}
      preview={`${formatter.date(booking.startTime)} u ${formatter.time(booking.startTime)} — potvrdite da termin ostane vaš.`}
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Lista čekanja"
          badge="Slobodan termin"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Oslobodio se termin za vas</Heading>
          <Paragraph theme={theme}>
            {firstName ? `${firstName}, ` : ""}termin koji odgovara vašem
            zahtjevu upravo je postao slobodan. Potvrdite ga poveznicom ispod i
            rezervacija je gotova.
          </Paragraph>

          <div style={{ height: `${theme.spacing}px` }} />
          <DateHero
            theme={theme}
            primary={formatter.date(booking.startTime)}
            secondary={formatter.range(booking.startTime, booking.endTime)}
          />

          {deadline ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <Callout
                theme={theme}
                title={
                  waitlist?.exclusive
                    ? `Termin čuvamo za vas do ${deadline}`
                    : `Potvrdite do ${deadline}`
                }
              >
                {waitlist?.exclusive
                  ? "Nitko ga u međuvremenu ne može rezervirati. Ako se ne javite do tada, termin ide sljedećem klijentu na listi."
                  : "Obavijest je poslana i drugim klijentima s liste čekanja, pa termin dobiva onaj tko prvi potvrdi."}
              </Callout>
            </>
          ) : null}

          {waitlist?.actionUrl ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <ButtonRow theme={theme}>
                <ActionButton theme={theme} href={waitlist.actionUrl}>
                  Potvrdi termin
                </ActionButton>
                {waitlist.declineUrl ? (
                  <ActionButton
                    theme={theme}
                    href={waitlist.declineUrl}
                    variant="OUTLINE"
                  >
                    Ne trebam ovaj termin
                  </ActionButton>
                ) : null}
              </ButtonRow>
            </>
          ) : null}

          <Divider theme={theme} />
          <SectionLabel theme={theme}>Detalji termina</SectionLabel>
          <BookingSummary theme={theme} data={data} formatter={formatter} />

          <Divider theme={theme} />
          <Paragraph theme={theme} muted>
            Ako vam ovaj termin ne odgovara, ne morate ništa učiniti — ostajete
            na listi čekanja i javit ćemo vam se za sljedeći slobodan termin
            {business.contactPhone ? `. Za dogovor nazovite ${business.contactPhone}` : ""}.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
