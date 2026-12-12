import {
  FormCardSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  SaveBarSkeleton,
} from "~/components/admin/page/skeletons";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

/** Brend: logo, colours and font on the left, the e-mail preview on the right. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje brenda" contained={false}>
      <PageHeaderSkeleton actions={0} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <div className="space-y-6">
          <Card className="space-y-4 p-4 sm:p-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-28 w-full" />
          </Card>
          <Card className="space-y-4 p-4 sm:p-5">
            <Skeleton className="h-5 w-16" />
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-10 w-12" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-9 w-32" />
              </div>
            ))}
          </Card>
          <FormCardSkeleton fields={1} columns={1} description={false} />
        </div>
        <Card className="space-y-4 p-4 sm:p-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-3 w-64" />
        </Card>
      </div>
      <SaveBarSkeleton />
    </PageSkeleton>
  );
}
