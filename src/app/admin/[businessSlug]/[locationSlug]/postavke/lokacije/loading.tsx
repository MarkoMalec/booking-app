import {
  PageHeaderSkeleton,
  PageSkeleton,
  TableSkeleton,
} from "~/components/admin/page/skeletons";

export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje lokacija" contained={false}>
      <PageHeaderSkeleton />
      <TableSkeleton columns={5} rows={3} twoLine={false} />
    </PageSkeleton>
  );
}
