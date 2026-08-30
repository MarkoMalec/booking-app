import { notFound } from "next/navigation";
import AppointmentForm from "~/components/forms/appointments/AppointmentForm";
import { getPublicBookingCatalog } from "~/lib/public-booking/catalog";
import { DemoRibbon } from "~/components/public-booking/DemoRibbon";

export const dynamic = "force-dynamic";

export default async function HostedBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ businessSlug }, query] = await Promise.all([params, searchParams]);
  const rawLocationSlug = query.locationSlug;
  const locationSlug = Array.isArray(rawLocationSlug)
    ? rawLocationSlug[0]
    : rawLocationSlug;
  const catalog = await getPublicBookingCatalog(businessSlug, locationSlug);
  if (!catalog) notFound();

  return (
    <main
      className="min-h-screen py-4 sm:py-10"
      style={{ background: catalog.business.appearance.surfaceColor }}
    >
      {catalog.business.demoMode && <DemoRibbon />}
      <header className="mx-auto max-w-[1220px] px-4 text-center">
        <p
          className="text-sm font-medium uppercase tracking-[0.2em]"
          style={{ color: catalog.business.appearance.primaryColor }}
        >
          Online rezervacija
        </p>
        <h1
          className="mt-2 text-3xl font-semibold"
          style={{ color: catalog.business.appearance.textColor }}
        >
          {catalog.business.name}
        </h1>
      </header>
      <AppointmentForm
        initialCatalog={catalog}
        requireLocationSelection={
          !locationSlug && catalog.business.locations.length > 1
        }
      />
    </main>
  );
}
