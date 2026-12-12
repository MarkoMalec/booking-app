import Link from "next/link";
import { WaitlistEntryManager } from "~/components/public-booking/WaitlistEntryManager";
import { WAITLIST_ENTRY_STATUS_LABELS } from "~/lib/waitlist/settings";
import { getPublicWaitlistEntry } from "~/lib/waitlist/offers";
import { PublicBrandTheme } from "~/components/public-booking/PublicBrandTheme";

export const dynamic = "force-dynamic";

const WEEKDAYS = [
  "nedjelja",
  "ponedjeljak",
  "utorak",
  "srijeda",
  "četvrtak",
  "petak",
  "subota",
];

function timeLabel(earliest: string | null, latest: string | null) {
  if (earliest && latest) return `${earliest} – ${latest}`;
  if (earliest) return `od ${earliest}`;
  if (latest) return `do ${latest}`;
  return "bilo kada tijekom radnog vremena";
}

export default async function WaitlistEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const query = await searchParams;
  const result = query.token ? await getPublicWaitlistEntry(query.token) : null;

  if (!result || !query.token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
        <div className="max-w-lg rounded-xl bg-white p-8 text-center shadow-xs">
          <h1 className="text-2xl font-semibold">Poveznica nije valjana</h1>
          <p className="mt-3 text-muted-foreground">
            Prijava više ne postoji ili poveznica nije potpuna.
          </p>
          <Link className="mt-6 inline-block text-primary underline" href="/">
            Povratak
          </Link>
        </div>
      </main>
    );
  }

  const { business, entry } = result;
  const date = new Intl.DateTimeFormat("hr-HR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const sameDay = entry.earliestDate === entry.latestDate;
  const isOpen = entry.status === "ACTIVE" || entry.status === "OFFERED";

  return (
    <PublicBrandTheme appearance={business.appearance}>
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-2xl rounded-xl bg-card p-8 shadow-xs">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">
            Lista čekanja
          </p>
          <h1 className="mt-2 text-3xl font-semibold">
            {isOpen ? "Vaša prijava je aktivna" : "Vaša prijava je zatvorena"}
          </h1>
          <p className="mt-3 text-muted-foreground">
            {business.name} · {business.location.name} ·{" "}
            {WAITLIST_ENTRY_STATUS_LABELS[entry.status]}
          </p>
          {!isOpen && entry.closedReason && (
            <p className="mt-2 text-sm text-muted-foreground">
              {entry.closedReason}
            </p>
          )}

          <dl className="mt-6 grid gap-4 rounded-lg border p-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">
                {entry.services.length > 1 ? "Usluge" : "Usluga"}
              </dt>
              <dd className="font-medium">{entry.services.join(" + ")}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Djelatnik</dt>
              <dd className="font-medium">
                {entry.workerName ?? "Bilo tko slobodan"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                {sameDay ? "Datum" : "Razdoblje"}
              </dt>
              <dd className="font-medium">
                {sameDay
                  ? date.format(new Date(`${entry.earliestDate}T00:00:00.000Z`))
                  : `${date.format(new Date(`${entry.earliestDate}T00:00:00.000Z`))} – ${date.format(
                      new Date(`${entry.latestDate}T00:00:00.000Z`),
                    )}`}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Vrijeme</dt>
              <dd className="font-medium">
                {timeLabel(entry.earliestTime, entry.latestTime)}
              </dd>
            </div>
            {entry.daysOfWeek.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Samo danima</dt>
                <dd className="font-medium">
                  {entry.daysOfWeek
                    .map((day) => WEEKDAYS[day])
                    .filter(Boolean)
                    .join(", ")}
                </dd>
              </div>
            )}
            {entry.note && (
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Napomena</dt>
                <dd className="font-medium">{entry.note}</dd>
              </div>
            )}
          </dl>

          <div className="mt-6 space-y-4">
            <WaitlistEntryManager token={query.token} open={isOpen} />
            <Link
              className="inline-block text-sm text-primary underline"
              href={`/book/${encodeURIComponent(business.slug)}/${encodeURIComponent(business.location.slug)}`}
            >
              Pogledaj slobodne termine
            </Link>
          </div>
        </div>
      </main>
    </PublicBrandTheme>
  );
}
