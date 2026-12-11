import { Skeleton } from "~/components/ui/skeleton";

/**
 * Only the panel below the tabs is replaced.
 *
 * The header and the tab row live in the layout, so they stay on screen while
 * a sibling tab loads — the section never blinks out from under the pointer.
 */
export default function Loading() {
  return (
    <div
      className="space-y-6"
      aria-label="Učitavanje postavki lokacije"
      aria-busy="true"
    >
      <section className="space-y-5 rounded-xl border bg-card p-4 sm:p-5">
        <div className="space-y-2">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-4 w-32 max-w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-md" />
          ))}
        </div>
      </section>
      <div className="flex justify-end rounded-xl border p-3">
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
  );
}
