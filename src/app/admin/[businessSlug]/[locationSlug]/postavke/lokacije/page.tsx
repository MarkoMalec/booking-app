import Link from "next/link";
import { NewLocationDialog } from "~/components/admin/locations/NewLocationDialog";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { Badge } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { openingHoursSummary } from "~/lib/admin/opening-hours-summary";
import { adminPath } from "~/lib/admin/routes";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

/** The business's locations; each opens its own settings. */
export default async function LocationsPage() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const canCreate = hasPermission(context.actor, PERMISSIONS.LOCATIONS_CREATE, {
    businessId,
  });
  const canEdit = (locationId: string) =>
    hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId,
      locationId,
    });
  const header = (
    <PageHeader
      destination="locations"
      description="Vaše poslovnice. Otvorite lokaciju za kontakt, radno vrijeme i pravila rezervacija."
      actions={canCreate && <NewLocationDialog />}
    />
  );
  if (!canCreate && !context.locations.some(({ id }) => canEdit(id))) {
    return header;
  }

  const now = new Date();
  const visibleIds = context.locations.map((location) => location.id);
  const [locations, workerCounts] = await Promise.all([
    prisma.location.findMany({
      where: { businessId, id: { in: visibleIds }, status: "ACTIVE" },
      orderBy: [{ name: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        addressLine1: true,
        postalCode: true,
        city: true,
        publicBookingEnabled: true,
        openingHours: true,
      },
    }),
    prisma.workerLocationAssignment.groupBy({
      by: ["locationId"],
      where: {
        businessId,
        locationId: { in: visibleIds },
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
      _count: { workerId: true },
    }),
  ]);
  const workers = new Map(
    workerCounts.map((row) => [row.locationId, row._count.workerId]),
  );

  return (
    <>
      {header}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lokacija</TableHead>
              <TableHead>Adresa</TableHead>
              <TableHead>Online rezervacije</TableHead>
              <TableHead>Djelatnici</TableHead>
              <TableHead>Radno vrijeme</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {locations.map((location) => (
              <TableRow key={location.id}>
                <TableCell className="font-medium">
                  {canEdit(location.id) ? (
                    <Link
                      href={adminPath(
                        context.business.slug,
                        location.slug,
                        "postavke/lokacija/podaci",
                      )}
                      className="hover:underline"
                    >
                      {location.name} ›
                    </Link>
                  ) : (
                    location.name
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {[location.addressLine1, location.postalCode, location.city]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={location.publicBookingEnabled ? "ok" : "neutral"}
                  >
                    {location.publicBookingEnabled ? "Uključene" : "Isključene"}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">
                  {workers.get(location.id) ?? 0}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {openingHoursSummary(location.openingHours)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
