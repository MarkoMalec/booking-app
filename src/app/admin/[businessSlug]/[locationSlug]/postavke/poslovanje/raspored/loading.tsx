import { Skeleton } from "~/components/ui/skeleton";

function SettingsFieldSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-32 max-w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

function OpeningHoursRowSkeleton() {
  return (
    <div className="grid items-center gap-3 rounded-md border p-3 sm:grid-cols-[140px_90px_1fr_1fr]">
      <Skeleton className="h-4 w-24" />
      <div className="flex items-center gap-2">
        <Skeleton className="size-4" />
        <Skeleton className="h-4 w-14" />
      </div>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-8 pb-12"
      aria-label="Učitavanje dostupnosti i radnog vremena"
      aria-busy="true"
    >
      <div>
        <Skeleton className="h-9 w-80 max-w-full" />
        <div className="mt-3 max-w-4xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>

      <section className="space-y-5 rounded-xl border bg-card p-5">
        <div className="space-y-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <SettingsFieldSkeleton key={index} />
          ))}
        </div>

        <div className="space-y-2">
          <Skeleton className="h-5 w-44" />
          {Array.from({ length: 7 }).map((_, index) => (
            <OpeningHoursRowSkeleton key={index} />
          ))}
        </div>

        <div className="space-y-2">
          <Skeleton className="h-5 w-64" />
          <Skeleton className="h-10 w-44" />
        </div>

        <Skeleton className="h-10 w-56" />
      </section>
    </div>
  );
}
