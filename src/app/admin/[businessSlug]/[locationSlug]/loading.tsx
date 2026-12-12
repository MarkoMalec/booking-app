import {
  PageHeaderSkeleton,
  PageSkeleton,
  RowsCardSkeleton,
  StatTilesSkeleton,
} from "~/components/admin/page/skeletons";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

/** Pregled: tiles, the rest of the day, and the next two weeks beside the team. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje pregleda">
      <PageHeaderSkeleton />
      <StatTilesSkeleton />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex justify-between border-b px-5 py-4">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="divide-y">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 px-5 py-3">
                <div className="w-16 space-y-1.5">
                  <Skeleton className="h-4 w-11" />
                  <Skeleton className="h-3 w-9" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="hidden h-4 w-24 sm:block" />
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        </Card>
        <div className="space-y-6">
          <Card className="space-y-4 px-5 py-4">
            <Skeleton className="h-5 w-40" />
            <div className="flex h-32 items-end gap-1">
              {[55, 80, 20, 64, 72, 40, 66, 85, 92, 15, 58, 62, 74, 88].map(
                (height, index) => (
                  <Skeleton
                    key={index}
                    className="flex-1 rounded-b-none"
                    style={{ height: `${height}%` }}
                  />
                ),
              )}
            </div>
            <Skeleton className="h-4 w-full" />
          </Card>
          <RowsCardSkeleton rows={4} trailing="text" />
        </div>
      </div>
    </PageSkeleton>
  );
}
