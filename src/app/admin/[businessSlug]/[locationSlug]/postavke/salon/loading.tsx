import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function FieldSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Skeleton className="mb-2 h-4 w-28" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-5xl space-y-7 pb-12"
      aria-label="Učitavanje podataka o poslovanju"
      aria-busy="true"
    >
      <div>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-2 h-9 w-64" />
        <div className="mt-3 max-w-2xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>

      <Card className="border-border/70 shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="w-full space-y-2">
              <Skeleton className="h-6 w-44" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            <FieldSkeleton />
            <FieldSkeleton />
            <FieldSkeleton />
            <FieldSkeleton />
            <FieldSkeleton className="md:col-span-2" />
            <FieldSkeleton />
          </div>

          <div className="border-t pt-6">
            <Skeleton className="h-5 w-52" />
            <Skeleton className="mt-2 h-4 w-[34rem] max-w-full" />
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <FieldSkeleton className="md:col-span-2" />
              <FieldSkeleton />
              <FieldSkeleton />
              <FieldSkeleton className="md:col-span-2" />
              <FieldSkeleton className="md:col-span-2" />
            </div>
          </div>

          <div className="flex justify-end">
            <Skeleton className="h-10 w-36" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
