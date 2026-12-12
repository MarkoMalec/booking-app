import { Skeleton } from "~/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-screen-2xl pb-16"
      aria-label="Učitavanje vodiča za postavljanje"
      aria-busy="true"
    >
      <Skeleton className="h-[11.5rem] w-full rounded-2xl sm:h-[10.5rem]" />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="space-y-2 rounded-2xl border p-3">
          {Array.from({ length: 9 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-xl" />
          ))}
        </div>

        <div className="rounded-2xl border">
          <div className="space-y-3 border-b px-5 py-6 sm:px-8">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-72 max-w-full" />
            <Skeleton className="h-4 w-full max-w-xl" />
          </div>
          <div className="space-y-4 px-5 py-6 sm:px-8">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-11 w-40 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
