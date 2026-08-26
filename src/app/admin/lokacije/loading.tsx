import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function LocationCardSkeleton() {
  return (
    <Card className="border-border/70 shadow-sm">
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div className="flex min-w-0 items-center gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-9 w-16" />
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className="h-4 w-48 max-w-[75%]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className="h-4 w-44 max-w-[70%]" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex flex-col items-center gap-1.5">
              <Skeleton className="h-5 w-6" />
              <Skeleton className="h-3 w-14" />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>

        <Skeleton className="h-8 w-full" />
      </CardContent>
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl pb-12"
      aria-label="Učitavanje lokacija"
      aria-busy="true"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-2xl">
            <Skeleton className="h-5 w-24" />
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
            <LocationCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}
