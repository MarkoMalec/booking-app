import {
  PageHeaderSkeleton,
  PageSkeleton,
  RowsCardSkeleton,
} from "~/components/admin/page/skeletons";

export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje obavijesti">
      <PageHeaderSkeleton actions={0} />
      <RowsCardSkeleton rows={5} trailing="buttons" />
    </PageSkeleton>
  );
}
