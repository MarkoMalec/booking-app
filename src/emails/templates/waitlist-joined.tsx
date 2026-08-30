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

export function waitlistJoinedSubject(data: BookingEmailData) {
  return `Na listi ste čekanja — ${data.business.name}`;
}

export function WaitlistJoinedEmail({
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
      title={waitlistJoinedSubject(data)}
      preview="Javit ćemo vam se čim se oslobodi termin koji vam odgovara."
    >
      <CardShell theme={theme}>
        <CardHeader
          theme={theme}
          eyebrow="Lista čekanja"
          badge="Na čekanju"
          wordmark={business.name}
        />
        <CardBody theme={theme}>
          <Heading theme={theme}>Zabilježili smo vaš zahtjev</Heading>
          <Paragraph theme={theme}>
            {firstName ? `${firstName}, ` : ""}na listi ste čekanja u salonu{" "}
            {business.name}. Čim se oslobodi termin koji odgovara vašem
            zahtjevu, javit ćemo vam se e-mailom s poveznicom za potvrdu.
            Ne morate ništa poduzimati.
          </Paragraph>

          <Divider theme={theme} />
          <SectionLabel theme={theme}>Vaš zahtjev</SectionLabel>
          <WaitlistRequestSummary
            theme={theme}
            data={data}
            formatter={formatter}
          />

          {booking.note ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <Callout theme={theme} title="Vaša napomena" tone="MUTED">
                {booking.note}
              </Callout>
            </>
          ) : null}

          <div style={{ height: `${theme.spacing}px` }} />
          <Callout theme={theme} title="Termin i dalje možete rezervirati sami">
            Lista čekanja ne blokira ništa. Ako u međuvremenu nađete termin koji
            vam odgovara, slobodno ga rezervirajte — javit ćemo vam se samo ako
            se oslobodi nešto iz vašeg zahtjeva.
          </Callout>

          {waitlist?.actionUrl ? (
            <>
              <div style={{ height: `${theme.spacing}px` }} />
              <ButtonRow theme={theme}>
                <ActionButton theme={theme} href={waitlist.actionUrl}>
                  Pregledaj ili otkaži prijavu
                </ActionButton>
              </ButtonRow>
            </>
          ) : null}

          <Divider theme={theme} />
          <Paragraph theme={theme} muted>
            Ako se predomislite, prijavu možete ukloniti u svakom trenutku
            {business.contactPhone ? ` ili nas nazvati na ${business.contactPhone}` : ""}.
          </Paragraph>
        </CardBody>
      </CardShell>
      <Spacer height={8} />
      <Footer theme={theme} business={business} location={location} />
    </EmailDocument>
  );
}
