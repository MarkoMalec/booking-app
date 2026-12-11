import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";

/** Opens on what the system does, not on what it looks like. */
export default async function EmailSettingsIndex({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  redirect(
    adminPath(
      businessSlug,
      locationSlug,
      "postavke/poslovanje/poruke/automatizacija",
    ),
  );
}
