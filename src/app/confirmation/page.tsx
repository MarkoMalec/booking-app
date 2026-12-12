import Link from "next/link";
import { CancelBookingCard } from "~/components/booking/CancelBookingCard";
import { EmbedMessenger } from "~/components/booking/EmbedMessenger";
import { googleCalendarUrl } from "~/lib/calendar/google";
import { getPublicBookingConfirmation } from "~/lib/public-booking/confirmation";
import { resolvePublicEmbedParentOrigin } from "~/lib/public-booking/origins";
import { PublicBrandTheme } from "~/components/public-booking/PublicBrandTheme";

export const dynamic = "force-dynamic";

export default async function ConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; parentOrigin?: string }>;
}) {
  const query = await searchParams;
  const token = query.token;
  const confirmation = token ? await getPublicBookingConfirmation(token) : null;
  const parentOrigin = resolvePublicEmbedParentOrigin(query.parentOrigin);

  if (!confirmation || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
        <div className="max-w-lg rounded-xl bg-white p-8 text-center shadow-xs">
          <h1 className="text-2xl font-semibold">Poveznica nije valjana</h1>
          <p className="mt-3 text-muted-foreground">
            Potvrda je istekla ili poveznica nije potpuna. Otvorite novu
            rezervaciju ili se obratite salonu.
          </p>
          <Link className="mt-6 inline-block text-primary underline" href="/">
            Povratak
          </Link>
        </div>
      </main>
    );
  }

  const { booking, business, cancellation } = confirmation;
  const cancelled = booking.status.startsWith("CANCELLED_");
  const calendarUrl = googleCalendarUrl({
    title: `${booking.segments.map((segment) => segment.name).join(" + ")} — ${business.name}`,
    startTime: booking.startTime,
    endTime: booking.endTime,
    details: booking.segments
      .map(
        (segment) =>
          `${segment.name}: ${segment.worker.name} (${new Intl.DateTimeFormat(
            "hr-HR",
            {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: business.timezone,
            },
          ).format(new Date(segment.startTime))})`,
      )
      .join("\n"),
    location: business.address,
  });

  const formatter = new Intl.DateTimeFormat("hr-HR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: business.timezone,
  });

  return (
    <EmbedMessenger parentOrigin={parentOrigin}>
      <PublicBrandTheme appearance={business.appearance}>
        <main className="flex min-h-screen items-center justify-center p-6">
          <div className="w-full max-w-2xl rounded-xl bg-card p-8 shadow-xs">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">
              {cancelled ? "Termin otkazan" : "Termin potvrđen"}
            </p>
            <h1 className="mt-2 text-3xl font-semibold">
              Hvala, {booking.name}!
            </h1>
            <p className="mt-4 text-muted-foreground">
              {cancelled
                ? "Ovaj termin više ne vrijedi."
                : "Vaš termin je rezerviran. Ovu poveznicu sačuvajte — na njoj su detalji i možete otkazati termin."}
            </p>
            <dl className="mt-6 grid gap-4 rounded-lg border p-5 sm:grid-cols-2">
              {booking.segments.map((segment, index) => (
                <div key={`${segment.serviceId}-${segment.startTime}`}>
                  <dt className="text-sm text-muted-foreground">
                    Usluga {booking.segments.length > 1 ? index + 1 : ""}
                  </dt>
                  <dd className="font-medium">{segment.name}</dd>
                  <dd className="text-sm text-muted-foreground">
                    {segment.worker.name} ·{" "}
                    {formatter.format(new Date(segment.startTime))}
                  </dd>
                </div>
              ))}
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">
                  Početak posjeta
                </dt>
                <dd className="font-medium">
                  {formatter.format(new Date(booking.startTime))}
                </dd>
              </div>
              {booking.totalPrice !== null && (
                <div className="sm:col-span-2">
                  <dt className="text-sm text-muted-foreground">
                    Ukupna cijena
                  </dt>
                  <dd className="font-medium">
                    {new Intl.NumberFormat("hr-HR", {
                      style: "currency",
                      currency: business.currency,
                    }).format(booking.totalPrice)}
                  </dd>
                </div>
              )}
            </dl>
            {!cancelled && (
              <a
                className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-primary-foreground"
                href={calendarUrl}
                target="_blank"
                rel="noreferrer"
              >
                Dodaj u Google Kalendar
              </a>
            )}
            {business.contactPhone && (
              <p className="mt-5 text-sm text-muted-foreground">
                Pitanja:{" "}
                <a href={`tel:${business.contactPhone}`}>
                  {business.contactPhone}
                </a>
              </p>
            )}
            <CancelBookingCard
              token={token}
              cancellation={cancellation}
              timezone={business.timezone}
              contactPhone={business.contactPhone}
            />
          </div>
        </main>
      </PublicBrandTheme>
    </EmbedMessenger>
  );
}
