import {
  PageHeaderSkeleton,
  PageSkeleton,
  RowsCardSkeleton,
} from "~/components/admin/page/skeletons";
import { Skeleton } from "~/components/ui/skeleton";

/** Sve postavke: search, then one card of "setting · current value" rows per section. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje postavki" contained={false}>
      <PageHeaderSkeleton actions={0} />
      <Skeleton className="h-9 w-full" />
      <RowsCardSkeleton rows={3} />
      <RowsCardSkeleton rows={6} />
      <RowsCardSkeleton rows={3} />
    </PageSkeleton>
  );
}
