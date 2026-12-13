import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";

/** "Izgled forme" is now a tab of the widget page. */
export default async function BookingAppearanceRedirect({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  redirect(
    adminPath(businessSlug, locationSlug, "postavke/widget?tab=izgled"),
  );
}
