import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";

/** The section always opens on the question people come here to answer. */
export default async function LocationSettingsIndex({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  redirect(
    adminPath(businessSlug, locationSlug, "postavke/lokacija/radno-vrijeme"),
  );
}
