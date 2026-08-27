import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function FieldSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <Skeleton className="mb-2 h-4 w-28" />
      <Skeleton className={wide ? "h-28 w-full" : "h-10 w-full"} />
    </div>
  );
}

function CardHeadingSkeleton() {
  return (
    <div className="flex gap-3">
      <Skeleton className="size-9 shrink-0 rounded-lg" />
      <div className="w-full space-y-2">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div
      className="grid gap-5 lg:grid-cols-[1.5fr_1fr]"
      aria-label="Učitavanje profila djelatnika"
      aria-busy="true"
    >
      <Card className="shadow-sm">
        <CardHeader>
          <CardHeadingSkeleton />
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <FieldSkeleton />
          <FieldSkeleton />
          <FieldSkeleton />
          <div>
            <Skeleton className="mb-2 h-4 w-32" />
            <div className="flex gap-2">
              <Skeleton className="h-10 w-14" />
              <Skeleton className="h-10 flex-1" />
            </div>
          </div>
          <FieldSkeleton wide />
        </CardContent>
      </Card>

      <Card className="h-fit shadow-sm">
        <CardHeader>
          <CardHeadingSkeleton />
        </CardHeader>
        <CardContent>
          <FieldSkeleton />
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between lg:col-span-2">
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
  );
}
