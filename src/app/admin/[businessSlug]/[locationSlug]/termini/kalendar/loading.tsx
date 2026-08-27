import { Skeleton } from "~/components/ui/skeleton";

const calendarColumns = Array.from({ length: 7 });
const calendarRows = Array.from({ length: 8 });

export default function Loading() {
  return (
    <div
      className="mt-10 overflow-hidden rounded-2xl border bg-card shadow-lg"
      aria-label="Učitavanje kalendara"
      aria-busy="true"
    >
      <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Skeleton className="size-9" />
          <Skeleton className="size-9" />
          <Skeleton className="h-9 w-20" />
        </div>
        <Skeleton className="h-5 w-44" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-16" />
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[64rem]">
          <div className="grid grid-cols-[5rem_repeat(7,minmax(8rem,1fr))] border-b">
            <div className="border-r p-3" />
            {calendarColumns.map((_, index) => (
              <div
                key={index}
                className="flex flex-col items-center gap-2 border-r p-3 last:border-r-0"
              >
                <Skeleton className="h-3 w-12" />
                <Skeleton className="size-7 rounded-full" />
              </div>
            ))}
          </div>

          {calendarRows.map((_, rowIndex) => (
            <div
              key={rowIndex}
              className="grid min-h-20 grid-cols-[5rem_repeat(7,minmax(8rem,1fr))] border-b last:border-b-0"
            >
              <div className="border-r p-3">
                <Skeleton className="h-3 w-10" />
              </div>
              {calendarColumns.map((__, columnIndex) => (
                <div key={columnIndex} className="border-r p-2 last:border-r-0">
                  {(rowIndex + columnIndex) % 5 === 1 && (
                    <Skeleton className="h-12 w-full rounded-lg" />
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
