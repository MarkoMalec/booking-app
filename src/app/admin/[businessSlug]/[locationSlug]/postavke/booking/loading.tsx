import {
  FormCardSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
} from "~/components/admin/page/skeletons";

export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje izgleda forme" contained={false}>
      <PageHeaderSkeleton actions={0} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <FormCardSkeleton fields={4} />
          <FormCardSkeleton fields={3} />
        </div>
        <FormCardSkeleton fields={1} columns={1} />
      </div>
    </PageSkeleton>
  );
}
