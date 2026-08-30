import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function CatalogServiceCardSkeleton() {
  return (
    <Card className="border-border/70 shadow-sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="size-9" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="min-h-10 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/5" />
        </div>
        <div className="mt-5 flex items-center justify-between border-t pt-4">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="mt-2 h-3 w-40" />
      </CardContent>
    </Card>
  );
}

function LocationServiceCardSkeleton() {
  return (
    <Card className="shadow-sm">
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div className="flex gap-3">
          <Skeleton className="size-8 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-6 w-11 rounded-full" />
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index}>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-2 h-10 w-full" />
          </div>
        ))}
        <Skeleton className="h-9 w-full sm:col-span-2" />
      </CardContent>
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-12 pb-12"
      aria-label="Učitavanje usluga i kategorija"
      aria-busy="true"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full max-w-2xl">
            <Skeleton className="h-9 w-64" />
            <div className="mt-3 space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <CatalogServiceCardSkeleton key={index} />
          ))}
        </div>
      </div>

      <section className="space-y-5">
        <div>
          <Skeleton className="h-5 w-28" />
          <Skeleton className="mt-2 h-7 w-80 max-w-full" />
          <div className="mt-3 max-w-2xl space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <LocationServiceCardSkeleton key={index} />
          ))}
        </div>
      </section>
    </div>
  );
}
