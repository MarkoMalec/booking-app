import {
  FormCardSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  SaveBarSkeleton,
} from "~/components/admin/page/skeletons";

/** Podaci o poslovanju: basic data, legal data, the save bar. */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje podataka o poslovanju" contained={false}>
      <PageHeaderSkeleton actions={0} />
      <FormCardSkeleton fields={6} />
      <FormCardSkeleton fields={5} />
      <SaveBarSkeleton />
    </PageSkeleton>
  );
}
