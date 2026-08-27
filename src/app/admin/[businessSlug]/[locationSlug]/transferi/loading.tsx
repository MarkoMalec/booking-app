import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function TransferCardSkeleton({ withActions }: { withActions: boolean }) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3">
          <Skeleton className="h-5 w-40" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <Skeleton className="h-7 w-24 rounded-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <Skeleton className="h-4 w-48 max-w-full" />
          <Skeleton className="h-4 w-48 max-w-full" />
        </div>
        <div className="rounded-lg bg-muted/40 p-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-3/5" />
        </div>
        <Skeleton className="h-3 w-64 max-w-full" />
        {withActions && (
          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-20" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl pb-12"
      aria-label="Učitavanje transfera djelatnika"
      aria-busy="true"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-3xl">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mt-2 h-9 w-72 max-w-full" />
            <div className="mt-3 space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </div>
          <Skeleton className="h-10 w-40 shrink-0" />
        </div>

        <div className="flex gap-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-32" />
        </div>

        <div className="space-y-4">
          <TransferCardSkeleton withActions />
          <TransferCardSkeleton withActions={false} />
          <TransferCardSkeleton withActions />
        </div>
      </div>
    </div>
  );
}
