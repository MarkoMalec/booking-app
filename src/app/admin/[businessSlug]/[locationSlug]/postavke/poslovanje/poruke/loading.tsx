import { RowsCardSkeleton } from "~/components/admin/page/skeletons";

/** The panel beside the preview; header, switch and save bar stay in the layout. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Učitavanje e-mail postavki">
      <RowsCardSkeleton rows={7} title={false} trailing="switch" />
    </div>
  );
}
