import type { ReactNode } from "react";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { cn } from "~/lib/utils";
import { PageContainer } from "./PageContainer";

/**
 * Loading states built from the same parts as the pages: the same card,
 * table and header shapes, so nothing jumps when the real content arrives.
 */

const repeat = (count: number) => Array.from({ length: count }, (_, i) => i);
/** Varying bar widths read as text instead of a grid of identical blocks. */
const WIDTHS = ["w-32", "w-24", "w-40", "w-28", "w-36", "w-20"];
const width = (index: number) => WIDTHS[index % WIDTHS.length]!;

/** The page frame. `contained: false` inside the settings area, which has its own. */
export function PageSkeleton({
  label,
  contained = true,
  children,
}: {
  label: string;
  contained?: boolean;
  children: ReactNode;
}) {
  const body = (
    <div aria-busy="true" aria-label={label} className="space-y-6">
      {children}
    </div>
  );
  return contained ? <PageContainer>{body}</PageContainer> : body;
}

export function PageHeaderSkeleton({ actions = 1 }: { actions?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex gap-2">
        {repeat(actions).map((index) => (
          <Skeleton key={index} className="h-9 w-32" />
        ))}
      </div>
    </div>
  );
}

/** Search box, an optional segmented switch, an optional count on the right. */
export function ToolbarSkeleton({
  search = true,
  segments = 0,
  selects = 0,
  count = false,
}: {
  search?: boolean;
  segments?: number;
  selects?: number;
  count?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {search && <Skeleton className="h-9 w-full sm:w-72" />}
      {repeat(selects).map((index) => (
        <Skeleton key={index} className="h-9 w-44" />
      ))}
      {segments > 0 && (
        <div className="flex gap-0.5 rounded-lg bg-muted p-[3px]">
          {repeat(segments).map((index) => (
            <Skeleton key={index} className="h-7 w-24 bg-card" />
          ))}
        </div>
      )}
      {count && <Skeleton className="ml-auto h-4 w-24" />}
    </div>
  );
}

export function StatTilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {repeat(count).map((index) => (
        <Card key={index} className="space-y-2.5 px-5 py-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-36" />
        </Card>
      ))}
    </div>
  );
}

/**
 * A list table: the real header row, then rows whose first cell can carry an
 * avatar, a colour dot or a checkbox like the page does.
 */
export function TableSkeleton({
  columns,
  rows = 6,
  leading,
  twoLine = true,
  title,
}: {
  columns: number;
  rows?: number;
  leading?: "avatar" | "dot" | "checkbox";
  /** First cell shows a second, smaller line (email, phone). */
  twoLine?: boolean;
  /** A card title above the table, as on the Usluge category cards. */
  title?: boolean;
}) {
  return (
    <Card className="overflow-hidden">
      {title && (
        <div className="flex items-center justify-between border-b px-5 py-3.5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-8 w-24" />
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            {repeat(columns).map((index) => (
              <TableHead key={index}>
                <Skeleton className="h-3 w-16" />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {repeat(rows).map((row) => (
            <TableRow key={row}>
              {repeat(columns).map((column) => (
                <TableCell key={column}>
                  {column === 0 ? (
                    <div className="flex items-center gap-3">
                      {leading === "avatar" && (
                        <Skeleton className="size-9 shrink-0 rounded-full" />
                      )}
                      {leading === "dot" && (
                        <Skeleton className="size-2.5 shrink-0 rounded-full" />
                      )}
                      {leading === "checkbox" && (
                        <Skeleton className="size-4 shrink-0 rounded-sm" />
                      )}
                      <div className="space-y-1.5">
                        <Skeleton className={cn("h-4", width(row))} />
                        {twoLine && <Skeleton className="h-3 w-24" />}
                      </div>
                    </div>
                  ) : (
                    <Skeleton
                      className={cn(
                        "h-4",
                        column === columns - 1
                          ? "ml-auto w-8"
                          : width(row + column),
                      )}
                    />
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/** A settings card: title, one line, then label + field pairs. */
export function FormCardSkeleton({
  fields = 4,
  columns = 2,
  description = true,
}: {
  fields?: number;
  columns?: 1 | 2;
  description?: boolean;
}) {
  return (
    <Card className="space-y-5 p-4 sm:p-5">
      <div className="space-y-2">
        <Skeleton className="h-5 w-40" />
        {description && <Skeleton className="h-4 w-72 max-w-full" />}
      </div>
      <div className={cn("grid gap-4", columns === 2 && "sm:grid-cols-2")}>
        {repeat(fields).map((index) => (
          <div key={index} className="space-y-1.5">
            <Skeleton className={cn("h-4", width(index))} />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
    </Card>
  );
}

/** A card of plain rows (label left, value or control right). */
export function RowsCardSkeleton({
  rows = 5,
  title = true,
  trailing = "text",
}: {
  rows?: number;
  title?: boolean;
  trailing?: "text" | "switch" | "buttons" | "badge";
}) {
  return (
    <Card className="overflow-hidden">
      {title && (
        <div className="border-b px-5 py-3.5">
          <Skeleton className="h-5 w-40" />
        </div>
      )}
      <div className="divide-y">
        {repeat(rows).map((index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-3.5">
            {trailing === "switch" && (
              <Skeleton className="h-5 w-9 shrink-0 rounded-full" />
            )}
            <Skeleton className={cn("h-4 sm:w-48", width(index))} />
            <Skeleton
              className={cn("h-4 flex-1", index % 2 ? "max-w-xs" : "max-w-sm")}
            />
            {trailing === "buttons" && (
              <>
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-8 w-20" />
              </>
            )}
            {trailing === "badge" && (
              <Skeleton className="h-5 w-16 rounded-full" />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

/** The sticky save bar, in its quiet "all saved" state. */
export function SaveBarSkeleton() {
  return (
    <Card className="flex items-center gap-3 px-4 py-3">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="ml-auto h-9 w-20" />
    </Card>
  );
}
