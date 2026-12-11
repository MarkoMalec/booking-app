import { notFound } from "next/navigation";
import { OpeningHoursForm } from "~/components/admin/location-settings/OpeningHoursForm";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function OpeningHoursSettingsPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  // The layout above already refuses the page without a location; this only
  // narrows the type for the query below.
  if (!location) notFound();

  const data = await prisma.location.findUniqueOrThrow({
    relationLoadStrategy: "join",
    where: { id: location.id },
    select: {
      timezone: true,
      openingHours: {
        orderBy: { dayOfWeek: "asc" },
        select: {
          dayOfWeek: true,
          opensAt: true,
          closesAt: true,
          isClosed: true,
        },
      },
      closures: {
        where: { endsAt: { gt: new Date() } },
        orderBy: { startsAt: "asc" },
        select: { startsAt: true, endsAt: true, reason: true },
      },
    },
  });

  return (
    <OpeningHoursForm
      initial={{
        timezone: data.timezone,
        openingHours: data.openingHours,
        closures: data.closures.map((entry) => ({
          startsAt: entry.startsAt.toISOString(),
          endsAt: entry.endsAt.toISOString(),
          reason: entry.reason ?? "",
        })),
      }}
    />
  );
}

export const dynamic = "force-dynamic";
