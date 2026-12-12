import {
  FormCardSkeleton,
  PageSkeleton,
  RowsCardSkeleton,
  SaveBarSkeleton,
} from "~/components/admin/page/skeletons";

/**
 * Only the form is replaced: the header lives in the layout and the menu in
 * the settings layout, so both stay on screen while a sibling page loads.
 */
export default function Loading() {
  return (
    <PageSkeleton label="Učitavanje postavki lokacije" contained={false}>
      <RowsCardSkeleton rows={7} trailing="switch" />
      <FormCardSkeleton fields={2} />
      <SaveBarSkeleton />
    </PageSkeleton>
  );
}
