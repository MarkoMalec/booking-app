import { redirect } from "next/navigation";
import { adminPath } from "~/lib/admin/routes";

/**
 * The overlay URL, reached without the e-mail settings behind it.
 *
 * A reload or a shared link bypasses the interception, and a dialog floating
 * over nothing is not a page. The settings have a real home under the
 * location, so hand people that instead of a second copy.
 */
export default async function WaitlistOverlayFallback({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  redirect(
    adminPath(businessSlug, locationSlug, "postavke/lokacija/lista-cekanja"),
  );
}
