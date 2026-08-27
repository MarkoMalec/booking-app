import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function WorkerServiceCardSkeleton() {
  return (
    <Card className="border-primary/30 shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-44 max-w-full" />
          </div>
          <Skeleton className="h-6 w-11 rounded-full" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 rounded-lg border bg-background p-3">
          <Skeleton className="size-5 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-36 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-4 w-7" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="space-y-5"
      aria-label="Učitavanje usluga djelatnika"
      aria-busy="true"
    >
      <div>
        <Skeleton className="h-6 w-64" />
        <div className="mt-2 max-w-3xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <WorkerServiceCardSkeleton key={index} />
        ))}
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-10 w-36" />
      </div>
    </div>
  );
}
