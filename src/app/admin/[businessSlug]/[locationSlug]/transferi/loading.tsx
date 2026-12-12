import {
  PageHeaderSkeleton,
  PageSkeleton,
  RowsCardSkeleton,
} from "~/components/admin/page/skeletons";
import { Skeleton } from "~/components/ui/skeleton";

/** Transferi: decisions first, then what is running, then the history button. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje transfera">
      <PageHeaderSkeleton />
      <RowsCardSkeleton rows={2} trailing="buttons" />
      <RowsCardSkeleton rows={2} trailing="badge" />
      <Skeleton className="h-9 w-44" />
    </PageSkeleton>
  );
}
