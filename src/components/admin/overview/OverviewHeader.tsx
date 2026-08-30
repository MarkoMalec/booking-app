import Link from "next/link";
import { CalendarDays, Clock3, DoorClosed, MapPin, Sparkles } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  appointmentsLabel,
  greetingFor,
  longDateLabel,
  timeLabel,
} from "~/lib/dashboard/labels";
import type { DashboardOverview } from "~/lib/dashboard/types";

/**
 * The welcome. Everything above the fold answers one question -- "what am I
 * walking into today?" -- before the reader has to interpret a single number.
 */
export function OverviewHeader({
  name,
  overview,
}: {
  name: string | null;
  overview: DashboardOverview;
}) {
  const now = new Date(overview.now);
  const hour = Number(timeLabel(now, overview.timezone).slice(0, 2));

  return (
    <section className="relative overflow-hidden rounded-2xl border bg-card px-5 py-6 shadow-sm sm:px-8 sm:py-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-accent/60 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-24 size-64 rounded-full bg-primary/5 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
            {overview.isAllLocations ? (
              <Sparkles className="size-3.5" />
            ) : (
              <MapPin className="size-3.5" />
            )}
            {overview.isAllLocations
              ? `${overview.scopeName} · sve lokacije`
              : overview.scopeName}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Bok{name ? `, ${name}` : ""}
            <span className="ml-1.5 inline-block">👋</span>
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {greetingFor(hour)}. {daySummary(overview)}
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-3 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <InfoChip icon={CalendarDays}>
              {longDateLabel(now, overview.timezone)}
            </InfoChip>
            {overview.today.isClosed ? (
              <InfoChip icon={DoorClosed}>Danas zatvoreno</InfoChip>
            ) : (
              overview.today.openingLabel && (
                <InfoChip icon={Clock3}>
                  Otvoreno {overview.today.openingLabel}
                </InfoChip>
              )
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href={`${overview.base}/termini/kalendar`}>
                <CalendarDays />
                Otvori kalendar
              </Link>
            </Button>
            {overview.can.viewWaitlist && (
              <Button asChild variant="outline">
                <Link href={`${overview.base}/lista-cekanja`}>
                  Lista čekanja
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function InfoChip({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
      <Icon className="size-3.5" />
      {children}
    </span>
  );
}

/** One sentence that makes the rest of the page optional if you are in a hurry. */
function daySummary({ today, isPersonalView }: DashboardOverview) {
  const you = isPersonalView ? "te" : "vas";
  if (today.isClosed && !today.visits) {
    return today.tomorrowVisits
      ? `Lokacija danas ne radi, a sutra ${you} čeka ${appointmentsLabel(today.tomorrowVisits)}.`
      : "Lokacija danas ne radi i u kalendaru nema termina.";
  }
  if (!today.visits) {
    return today.tomorrowVisits
      ? `Danas nema rezerviranih termina, ali sutra ih je ${today.tomorrowVisits}.`
      : "Danas i sutra nema rezerviranih termina — dobar dan za dogovaranje novih.";
  }
  if (!today.remaining) {
    return today.tomorrowVisits
      ? `Svi današnji termini (${today.visits}) su odrađeni. Sutra ${you} čeka ${appointmentsLabel(today.tomorrowVisits)}.`
      : `Svi današnji termini (${today.visits}) su odrađeni, a sutra je slobodno.`;
  }
  return `Danas je u rasporedu ${appointmentsLabel(today.visits)}, a ${today.remaining} ${today.remaining === 1 ? "je još" : "ih je još"} pred ${isPersonalView ? "tobom" : "vama"}.`;
}
