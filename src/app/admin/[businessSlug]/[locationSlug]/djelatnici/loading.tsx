import {
  PageHeaderSkeleton,
  PageSkeleton,
  TableSkeleton,
  ToolbarSkeleton,
} from "~/components/admin/page/skeletons";

export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje djelatnika">
      <PageHeaderSkeleton actions={2} />
      <ToolbarSkeleton segments={3} count />
      <TableSkeleton columns={7} rows={5} leading="avatar" />
    </PageSkeleton>
  );
}
