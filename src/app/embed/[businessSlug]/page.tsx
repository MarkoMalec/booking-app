import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { EmbedMessenger } from "~/components/booking/EmbedMessenger";
import AppointmentForm from "~/components/forms/appointments/AppointmentForm";
import { getPublicBookingCatalog } from "~/lib/public-booking/catalog";
import { DemoRibbon } from "~/components/public-booking/DemoRibbon";
import { resolvePublicEmbedParentOrigin } from "~/lib/public-booking/origins";
import { recordWidgetSeen } from "~/lib/public-booking/widgetSeen";

export const dynamic = "force-dynamic";

export default async function EmbeddedBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessSlug: string }>;
  searchParams: Promise<{
    parentOrigin?: string;
    locationSlug?: string;
    layout?: string;
  }>;
}) {
  const [{ businessSlug }, query] = await Promise.all([params, searchParams]);
  const catalog = await getPublicBookingCatalog(
    businessSlug,
    query.locationSlug,
  );
  if (!catalog) notFound();
  const parentOrigin = resolvePublicEmbedParentOrigin(query.parentOrigin);
  const requestHeaders = await headers();
  // After the response: the booking form never waits on this bookkeeping.
  after(() =>
    recordWidgetSeen({
      businessSlug,
      parentOrigin,
      referer: requestHeaders.get("referer"),
      appHost: requestHeaders.get("host"),
    }),
  );

  return (
    <EmbedMessenger parentOrigin={parentOrigin}>
      <main className="h-dvh min-h-0 overflow-hidden bg-transparent p-0 md:h-auto md:overflow-visible">
        {catalog.business.demoMode && <DemoRibbon />}
        <AppointmentForm
          initialCatalog={catalog}
          requireLocationSelection={
            !query.locationSlug && catalog.business.locations.length > 1
          }
          parentOrigin={parentOrigin}
          embedded
          fullscreen={query.layout === "fullscreen"}
        />
      </main>
    </EmbedMessenger>
  );
}
