import {
  PageHeaderSkeleton,
  PageSkeleton,
  TableSkeleton,
  ToolbarSkeleton,
} from "~/components/admin/page/skeletons";
import { Skeleton } from "~/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje liste čekanja">
      <PageHeaderSkeleton />
      <Skeleton className="h-4 w-96 max-w-full" />
      <ToolbarSkeleton segments={3} />
      <TableSkeleton columns={6} rows={5} />
    </PageSkeleton>
  );
}
