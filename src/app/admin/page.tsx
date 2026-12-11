import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";
import { getDashboardPageContext } from "~/lib/location/context";

/**
 * The scope-less entry point: sends you to your own business and location.
 *
 * Every admin URL carries a business and a location slug, and this is where
 * anything that cannot know them yet — a bookmark of `/admin`, the redirect
 * after signing in — is handed the right ones. Any query it was given is
 * carried across so a filtered view survives the hop.
 */
export default async function AdminEntryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [context, requested] = await Promise.all([
    getDashboardPageContext(),
    searchParams,
  ]);
  const query = new URLSearchParams();
  Object.entries(requested).forEach(([key, value]) => {
    if (value === undefined) return;
    if (Array.isArray(value)) {
      value.forEach((entry) => query.append(key, entry));
    } else {
      query.set(key, value);
    }
  });
  const destination = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? "all",
  );
  redirect(query.size ? `${destination}?${query}` : destination);
}
