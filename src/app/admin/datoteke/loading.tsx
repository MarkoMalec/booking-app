import { Skeleton } from "~/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-label="Učitavanje datoteka" aria-busy="true">
      <Skeleton className="h-7 w-28" />
      <Skeleton className="mt-2 h-4 w-20" />
    </div>
  );
}
