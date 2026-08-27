import { Card, CardContent } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function WorkerCardSkeleton() {
  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-36 max-w-full" />
            <div className="flex items-center gap-1.5">
              <Skeleton className="size-3.5" />
              <Skeleton className="h-4 w-44 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-9 w-20" />
        </div>
        <Skeleton className="mt-4 h-3 w-36" />
        <div className="mt-5 grid grid-cols-2 gap-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-2">
                <Skeleton className="size-4" />
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="mt-2 h-3 w-24 max-w-full" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-6 pb-12"
      aria-label="Učitavanje djelatnika"
      aria-busy="true"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-2xl">
          <Skeleton className="h-5 w-10" />
          <Skeleton className="mt-2 h-9 w-36" />
          <div className="mt-3 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </div>
        <Skeleton className="h-10 w-36 shrink-0" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <WorkerCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
