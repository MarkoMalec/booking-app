import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

function MemberCardSkeleton({ owner = false }: { owner?: boolean }) {
  return (
    <Card className="overflow-hidden shadow-sm">
      <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="min-w-0 space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-48 max-w-full" />
            <div className="flex items-center gap-1">
              <Skeleton className="size-3.5" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        </div>
        {!owner && (
          <div className="flex shrink-0 flex-col gap-3 sm:items-end">
            <div className="flex flex-col gap-2 sm:items-end">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-6 w-11 rounded-full" />
                </div>
              ))}
            </div>
            <Skeleton className="h-9 w-28" />
          </div>
        )}
      </CardHeader>
      {owner && (
        <CardContent>
          <div className="rounded-lg border border-dashed p-4">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-4/5" />
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function PermissionGroupSkeleton({
  members,
  owner = false,
}: {
  members: number;
  owner?: boolean;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-4 border-b pb-3">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-6 w-8 rounded-full" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: members }).map((_, index) => (
          <MemberCardSkeleton key={index} owner={owner && index === 0} />
        ))}
      </div>
    </section>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl pb-12"
      aria-label="Učitavanje uloga i ovlasti"
      aria-busy="true"
    >
      <div className="space-y-6">
        <div>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-2 h-9 w-80 max-w-full" />
          <div className="mt-3 max-w-3xl space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </div>

        <div className="rounded-xl border bg-muted/30 p-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>

        <div className="space-y-9">
          <PermissionGroupSkeleton members={1} owner />
          <PermissionGroupSkeleton members={3} />
          <PermissionGroupSkeleton members={2} />
        </div>
      </div>
    </div>
  );
}
