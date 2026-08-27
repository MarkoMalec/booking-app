import { Card, CardContent } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

function StatCardSkeleton() {
  return (
    <Card className="shadow-sm">
      <CardContent className="flex items-center gap-4 p-5">
        <Skeleton className="size-11 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-10" />
          <Skeleton className="h-4 w-32" />
        </div>
      </CardContent>
    </Card>
  );
}

function ClientRowSkeleton() {
  return (
    <TableRow>
      <TableCell className="px-4 py-3">
        <Skeleton className="h-4 w-32" />
      </TableCell>
      <TableCell className="px-4 py-3">
        <div className="min-w-48 space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-40" />
        </div>
      </TableCell>
      <TableCell className="px-4 py-3">
        <Skeleton className="h-6 w-8 rounded-full" />
      </TableCell>
      <TableCell className="px-4 py-3">
        <Skeleton className="h-4 w-52" />
      </TableCell>
      <TableCell className="px-4 py-3">
        <Skeleton className="h-4 w-20" />
      </TableCell>
      <TableCell className="px-4 py-3">
        <Skeleton className="size-9" />
      </TableCell>
    </TableRow>
  );
}

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-7 pb-12"
      aria-label="Učitavanje klijenata"
      aria-busy="true"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-2xl">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="mt-2 h-9 w-28" />
          <Skeleton className="mt-3 h-4 w-full" />
        </div>
        <Skeleton className="h-10 w-32 shrink-0" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <StatCardSkeleton key={index} />
        ))}
      </div>

      <Card className="overflow-hidden shadow-sm">
        <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="h-10 w-full sm:w-96" />
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {["w-16", "w-16", "w-14", "w-28", "w-16", "w-4"].map(
                  (width, index) => (
                    <TableHead key={index} className="px-4">
                      <Skeleton className={`h-4 ${width}`} />
                    </TableHead>
                  ),
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 8 }).map((_, index) => (
                <ClientRowSkeleton key={index} />
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-20" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-28" />
              <div className="flex gap-1">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="size-9" />
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
