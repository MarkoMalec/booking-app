import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

/** Only the form column reloads; the header, tabs and preview slot stay put. */
export default function Loading() {
  return (
    <div
      className="space-y-5"
      aria-label="Učitavanje e-mail postavki"
      aria-busy="true"
    >
      {Array.from({ length: 2 }).map((_, index) => (
        <Card key={index}>
          <CardHeader className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </CardHeader>
          <CardContent className="space-y-3">
            {Array.from({ length: 3 }).map((__, row) => (
              <Skeleton key={row} className="h-16 w-full rounded-xl" />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
