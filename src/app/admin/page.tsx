import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";
import { getDashboardPageContext } from "~/lib/location/context";

export default async function AdminEntryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [context, requested] = await Promise.all([
    getDashboardPageContext(),
    searchParams,
  ]);
  const next = requested.next;
  const suffix =
    typeof next === "string" &&
    next.split("/").every((segment) => /^[a-zA-Z0-9_-]+$/.test(segment))
      ? next
      : "";
  const query = new URLSearchParams();
  Object.entries(requested).forEach(([key, value]) => {
    if (key === "next" || value === undefined) return;
    if (Array.isArray(value)) {
      value.forEach((entry) => query.append(key, entry));
    } else {
      query.set(key, value);
    }
  });
  const destination = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? "all",
    suffix,
  );
  redirect(query.size ? `${destination}?${query}` : destination);
}
