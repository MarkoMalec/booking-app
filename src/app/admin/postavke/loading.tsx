import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function SettingsCardSkeleton({ index }: { index: number }) {
  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-start gap-3">
        <Skeleton className="size-9 shrink-0 rounded-lg" />
        <div className="w-full space-y-2">
          <Skeleton className="h-5 w-44 max-w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className={`h-4 ${index === 3 ? "w-4/5" : "w-3/5"}`} />
        </div>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-4 w-28" />
      </CardContent>
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-5xl space-y-7 pb-12"
      aria-label="Učitavanje centra za postavke"
      aria-busy="true"
    >
      <div>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-2 h-9 w-64" />
        <div className="mt-3 max-w-2xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <SettingsCardSkeleton key={index} index={index} />
        ))}
      </div>
    </div>
  );
}
