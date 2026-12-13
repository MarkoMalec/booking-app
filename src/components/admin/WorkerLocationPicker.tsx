import Link from "next/link";
import { MapPin } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { DashboardLocation } from "~/lib/location/context";

/**
 * In "Sve lokacije", which of the worker's locations this tab is editing,
 * switchable in place without leaving the business-wide view.
 */
export function WorkerLocationPicker({
  choices,
  activeId,
}: {
  choices: DashboardLocation[];
  activeId: string;
}) {
  if (choices.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="mr-1 flex items-center gap-1.5 text-muted-foreground">
        <MapPin className="size-4" /> Lokacija
      </span>
      {choices.length === 1 ? (
        <span className="font-medium">{choices[0]!.name}</span>
      ) : (
        choices.map((location) => (
          <Button
            key={location.id}
            size="sm"
            variant={location.id === activeId ? "secondary" : "ghost"}
            aria-current={location.id === activeId ? "true" : undefined}
            render={<Link href={`?lokacija=${location.slug}`} scroll={false} />}
            nativeButton={false}
          >
            {location.name}
          </Button>
        ))
      )}
    </div>
  );
}
