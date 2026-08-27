import { Skeleton } from "~/components/ui/skeleton";

export default function ShiftPlannerLoading() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-[520px] w-full" />
    </div>
  );
}
