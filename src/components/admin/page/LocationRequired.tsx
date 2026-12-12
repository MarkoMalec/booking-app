import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { adminPath } from "~/lib/admin/routes";
import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";

/**
 * A page that only makes sense for one location, opened in "Sve lokacije":
 * one click away from each location instead of a dead end.
 */
export function LocationRequired({
  destination,
  reason,
  businessSlug,
  path,
  locations,
}: {
  destination: string;
  /** Why this page needs a location, in one sentence. */
  reason: string;
  businessSlug: string;
  /** This page's path, opened under the chosen location. */
  path: string;
  locations: Array<{ id: string; name: string; slug: string }>;
}) {
  return (
    <PageContainer>
      <PageHeader destination={destination} />
      <Card className="border-dashed px-5 py-6">
        <p className="font-medium">Odaberite lokaciju</p>
        <p className="mt-1 text-sm text-muted-foreground">{reason}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {locations.map((location) => (
            <Button key={location.id} asChild variant="outline">
              <Link href={adminPath(businessSlug, location.slug, path)}>
                {location.name}
              </Link>
            </Button>
          ))}
        </div>
      </Card>
    </PageContainer>
  );
}
