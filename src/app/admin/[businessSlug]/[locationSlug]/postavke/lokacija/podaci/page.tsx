import { notFound } from "next/navigation";
import { ArchiveLocation } from "~/components/admin/locations/ArchiveLocation";
import { LocationDetailsForm } from "~/components/admin/locations/LocationDetailsForm";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function LocationDetailsPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  // The layout already refuses the page without a location.
  if (!location) notFound();

  const data = await prisma.location.findUniqueOrThrow({
    where: { id: location.id },
    select: {
      name: true,
      addressLine1: true,
      addressLine2: true,
      postalCode: true,
      city: true,
      countryCode: true,
      contactEmail: true,
      contactPhone: true,
      timezone: true,
      publicBookingEnabled: true,
    },
  });
  // Archiving the only location would leave the business with nowhere to book.
  const canArchive =
    context.actor.businessRole === "OWNER" && context.locations.length > 1;

  return (
    <>
      <LocationDetailsForm
        locationId={location.id}
        initial={{
          ...data,
          addressLine1: data.addressLine1 ?? "",
          addressLine2: data.addressLine2 ?? "",
          postalCode: data.postalCode ?? "",
          city: data.city ?? "",
          contactEmail: data.contactEmail ?? "",
          contactPhone: data.contactPhone ?? "",
        }}
      />
      {canArchive && (
        <ArchiveLocation
          location={{ id: location.id, name: location.name }}
          afterArchiveHref={`/admin/${encodeURIComponent(context.business.slug)}`}
        />
      )}
    </>
  );
}

export const dynamic = "force-dynamic";
