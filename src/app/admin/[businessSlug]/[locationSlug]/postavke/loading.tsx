import { Skeleton } from "~/components/ui/skeleton";

/**
 * Deliberately neutral.
 *
 * This boundary covers the settings hub *and* every section under it, so it
 * is the first thing shown when you enter Postavke from anywhere — whatever
 * you were aiming at. A hub-shaped grid of cards here flashed the wrong
 * layout on the way to a form; a heading and a block fit both, and the
 * section's own skeleton takes over a moment later.
 */
export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-6 pb-12"
      aria-label="Učitavanje postavki"
      aria-busy="true"
    >
      <div>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-2 h-9 w-72 max-w-full" />
        <div className="mt-3 max-w-2xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
      <div className="space-y-3 rounded-xl border p-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
