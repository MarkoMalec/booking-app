import {
  PageHeaderSkeleton,
  PageSkeleton,
} from "~/components/admin/page/skeletons";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

/** Uloge i ovlasti: one card of members, each with a role select. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje uloga i ovlasti" contained={false}>
      <PageHeaderSkeleton actions={0} />
      <Card className="divide-y overflow-hidden">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-3.5">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-44" />
            </div>
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="size-8" />
          </div>
        ))}
      </Card>
    </PageSkeleton>
  );
}
