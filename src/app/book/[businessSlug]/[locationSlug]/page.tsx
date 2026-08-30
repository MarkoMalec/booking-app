import { notFound } from "next/navigation";
import AppointmentForm from "~/components/forms/appointments/AppointmentForm";
import { getPublicBookingCatalog } from "~/lib/public-booking/catalog";
import { DemoRibbon } from "~/components/public-booking/DemoRibbon";

export const dynamic = "force-dynamic";

export default async function LocationBookingPage({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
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
        <p
          className="mt-2 opacity-70"
          style={{ color: catalog.business.appearance.textColor }}
        >
          {catalog.business.location.name}
        </p>
      </header>
      <AppointmentForm initialCatalog={catalog} />
    </main>
  );
}
