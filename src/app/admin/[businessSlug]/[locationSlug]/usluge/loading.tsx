import {
  PageHeaderSkeleton,
  PageSkeleton,
  TableSkeleton,
  ToolbarSkeleton,
} from "~/components/admin/page/skeletons";

/** Usluge: the toolbar, then one card per category. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje usluga">
      <PageHeaderSkeleton actions={2} />
      <ToolbarSkeleton selects={1} segments={2} />
      <TableSkeleton title columns={5} rows={5} leading="dot" twoLine={false} />
      <TableSkeleton title columns={5} rows={3} leading="dot" twoLine={false} />
    </PageSkeleton>
  );
}
