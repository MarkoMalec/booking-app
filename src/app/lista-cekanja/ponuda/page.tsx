import Link from "next/link";
import { WaitlistOfferClaim } from "~/components/public-booking/WaitlistOfferClaim";
import { getPublicWaitlistOffer } from "~/lib/waitlist/offers";
import { PublicBrandTheme } from "~/components/public-booking/PublicBrandTheme";

export const dynamic = "force-dynamic";

export default async function WaitlistOfferPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; odgovor?: string }>;
}) {
  const query = await searchParams;
  const offer = query.token ? await getPublicWaitlistOffer(query.token) : null;

  if (!offer || !query.token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
        <div className="max-w-lg rounded-xl bg-white p-8 text-center shadow-xs">
          <h1 className="text-2xl font-semibold">Poveznica nije valjana</h1>
          <p className="mt-3 text-muted-foreground">
            Ponuda je istekla ili poveznica nije potpuna. Obratite se salonu i
            rado ćemo vam pronaći termin.
          </p>
          <Link className="mt-6 inline-block text-primary underline" href="/">
            Povratak
          </Link>
        </div>
      </main>
    );
  }

  const { business } = offer;
  const dateTime = new Intl.DateTimeFormat("hr-HR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: business.timezone,
  });
  const time = new Intl.DateTimeFormat("hr-HR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: business.timezone,
  });

  return (
    <PublicBrandTheme appearance={business.appearance}>
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-2xl rounded-xl bg-card p-8 shadow-xs">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">
            Lista čekanja
          </p>
          <h1 className="mt-2 text-3xl font-semibold">
            Oslobodio se termin za vas
          </h1>
          <p className="mt-3 text-muted-foreground">
            {business.name} · {business.location.name}
          </p>

          <dl className="mt-6 grid gap-4 rounded-lg border p-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">Termin</dt>
              <dd className="text-lg font-medium">
                {dateTime.format(new Date(offer.offer.startTime))}
              </dd>
            </div>
            {offer.offer.segments.map((segment, index) => (
              <div key={`${segment.serviceId}-${segment.startTime}`}>
                <dt className="text-sm text-muted-foreground">
                  Usluga {offer.offer.segments.length > 1 ? index + 1 : ""}
                </dt>
                <dd className="font-medium">{segment.name}</dd>
                <dd className="text-sm text-muted-foreground">
                  {segment.workerName} ·{" "}
                  {time.format(new Date(segment.startTime))}
                </dd>
              </div>
            ))}
            {offer.offer.totalPrice !== null && (
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Ukupna cijena</dt>
                <dd className="font-medium">
                  {new Intl.NumberFormat("hr-HR", {
                    style: "currency",
                    currency: business.currency,
                  }).format(offer.offer.totalPrice)}
                </dd>
              </div>
            )}
            {business.location.address && (
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Lokacija</dt>
                <dd className="font-medium">{business.location.address}</dd>
              </div>
            )}
          </dl>

          <div className="mt-6">
            <WaitlistOfferClaim
              offer={offer}
              token={query.token}
              declineRequested={query.odgovor === "ne"}
            />
          </div>

          {business.contactPhone && (
            <p className="mt-6 text-sm text-muted-foreground">
              Trebate drugi termin? Nazovite nas na{" "}
              <a className="underline" href={`tel:${business.contactPhone}`}>
                {business.contactPhone}
              </a>
              .
            </p>
          )}
        </div>
      </main>
    </PublicBrandTheme>
  );
}
