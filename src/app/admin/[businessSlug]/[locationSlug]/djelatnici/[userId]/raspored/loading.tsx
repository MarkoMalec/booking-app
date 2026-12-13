import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function DayScheduleCardSkeleton({ enabled }: { enabled: boolean }) {
  return (
    <Card
      className={
        enabled ? "border-primary/30 shadow-xs" : "bg-muted/20 shadow-none"
      }
    >
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-6 w-11 rounded-full" />
          </div>
        </div>
      </CardHeader>

      {enabled && (
        <CardContent className="space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-8 w-28" />
            </div>
            <div className="grid items-end gap-2 sm:grid-cols-[auto_1fr_auto_1fr_auto]">
              <Skeleton className="mb-3 h-4 w-14" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-6" />
                <Skeleton className="h-10 w-full" />
              </div>
              <Skeleton className="mb-3 h-4 w-3" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-6" />
                <Skeleton className="h-10 w-full" />
              </div>
              <Skeleton className="mb-1 size-9" />
            </div>
          </div>

          <div className="border-t pt-5">
            <div className="space-y-3 rounded-xl bg-muted/40 p-3">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
                <Skeleton className="h-9 w-20" />
              </div>
              <div className="rounded-lg border border-dashed bg-background/60 px-3 py-4">
                <Skeleton className="mx-auto h-3 w-36" />
              </div>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export default function Loading() {
  return (
    <div
      className="space-y-5"
      aria-label="Učitavanje rasporeda djelatnika"
      aria-busy="true"
    >
      <div>
        <Skeleton className="h-7 w-72 max-w-full" />
        <div className="mt-2 max-w-3xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      </div>

      <div className="space-y-6">
        <Card className="overflow-hidden border-primary/20 shadow-xs">
          <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Skeleton className="size-11 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-52" />
              </div>
            </div>
            <Skeleton className="h-10 w-64 max-w-full" />
          </CardContent>
        </Card>

        <div className="grid items-start gap-4 xl:grid-cols-2">
          {Array.from({ length: 7 }).map((_, index) => (
            <DayScheduleCardSkeleton key={index} enabled={index < 5} />
          ))}
        </div>

        <Card className="shadow-xs">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <Skeleton className="size-11 shrink-0 rounded-xl" />
                <div className="w-full space-y-2">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-4 w-136 max-w-full" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              </div>
              <Skeleton className="h-10 w-40 shrink-0" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border border-dashed py-10">
              <Skeleton className="mx-auto h-4 w-48" />
            </div>
          </CardContent>
        </Card>

        <div className="sticky bottom-[calc(1rem+var(--island-space))] z-10 flex items-center justify-between gap-4 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur-sm">
          <Skeleton className="ml-2 h-4 w-48" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
    </div>
  );
}
