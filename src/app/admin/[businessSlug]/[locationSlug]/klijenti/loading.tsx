import {
  PageHeaderSkeleton,
  PageSkeleton,
  TableSkeleton,
  ToolbarSkeleton,
} from "~/components/admin/page/skeletons";
import { Skeleton } from "~/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje klijenata">
      <PageHeaderSkeleton actions={2} />
      <Skeleton className="h-11 w-full" />
      <ToolbarSkeleton search={false} segments={3} count />
      <TableSkeleton columns={7} rows={8} leading="checkbox" />
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
    </PageSkeleton>
  );
}
