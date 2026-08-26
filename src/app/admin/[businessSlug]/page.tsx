import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";
import { getDashboardPageContext } from "~/lib/location/context";

export default async function BusinessDashboardPage() {
  const context = await getDashboardPageContext();
  redirect(
    adminPath(context.business.slug, context.activeLocation?.slug ?? "all"),
  );
}
