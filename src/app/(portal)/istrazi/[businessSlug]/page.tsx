import { notFound, redirect } from "next/navigation";
import { prisma } from "~/lib/prisma";

export const dynamic = "force-dynamic";

/** `/istrazi/{business}` has no page of its own: it opens the first public location. */
export default async function BusinessRedirectPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const location = await prisma.location.findFirst({
    where: {
      business: { slug: businessSlug },
      status: "ACTIVE",
      publicBookingEnabled: true,
    },
    orderBy: { name: "asc" },
    select: { slug: true },
  });
  if (!location) notFound();
  redirect(`/istrazi/${businessSlug}/${location.slug}`);
}
