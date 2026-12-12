import { PageHeaderSkeleton, PageSkeleton } from "~/components/admin/page/skeletons";
import { Skeleton } from "~/components/ui/skeleton";

export default function ShiftPlannerLoading() {
  return (
    <PageSkeleton label="Učitavanje planera smjena">
      <PageHeaderSkeleton actions={0} />
      <Skeleton className="h-[560px] w-full rounded-[18px]" />
    </PageSkeleton>
  );
}
