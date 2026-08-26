import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { EmbedMessenger } from "~/components/booking/EmbedMessenger";
import AppointmentForm from "~/components/forms/appointments/AppointmentForm";
import { getPublicBookingCatalog } from "~/lib/public-booking/catalog";
import { resolvePublicEmbedParentOrigin } from "~/lib/public-booking/origins";

export const dynamic = "force-dynamic";

export default async function EmbeddedBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessSlug: string }>;
  searchParams: Promise<{ parentOrigin?: string; locationSlug?: string }>;
}) {
  const [{ businessSlug }, query, requestHeaders] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);
  const catalog = await getPublicBookingCatalog(
    businessSlug,
    query.locationSlug,
  );
  if (!catalog) notFound();
  const parentOrigin = resolvePublicEmbedParentOrigin(
    query.parentOrigin,
    requestHeaders.get("referer"),
  );

  return (
    <EmbedMessenger parentOrigin={parentOrigin}>
      <main className="h-dvh min-h-0 overflow-hidden bg-transparent p-0 md:h-auto md:min-h-[620px] md:overflow-visible">
        <AppointmentForm
          initialCatalog={catalog}
          requireLocationSelection={
            !query.locationSlug && catalog.business.locations.length > 1
          }
          parentOrigin={parentOrigin}
          embedded
        />
      </main>
    </EmbedMessenger>
  );
}
