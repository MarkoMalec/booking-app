import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { PageContainer } from "~/components/admin/page/PageContainer";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { AccountSettings } from "~/components/account/AccountSettings";
import { prisma } from "~/lib/prisma";
import { auth } from "~/server/auth";

export const metadata: Metadata = { title: "Moj račun" };

/** The signed-in person's own account: profile, two-step sign-in, password. */
export default async function AccountPage() {
  const userId = (await auth())?.user?.id;
  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: {
          name: true,
          email: true,
          emailVerified: true,
          twoFactorEnabledAt: true,
          totpSecret: true,
        },
      })
    : null;
  if (!user?.email) redirect("/prijava");

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader
        eyebrow="Račun"
        title="Moj račun"
        description="Vaši podaci za prijavu i zaštita računa."
      />
      <AccountSettings
        user={{
          name: user.name ?? "",
          email: user.email,
          emailVerified: !!user.emailVerified,
          twoFactorSince: user.twoFactorEnabledAt?.toISOString() ?? null,
          // Only whether a key exists: the key itself never leaves the server.
          hasApp: !!user.totpSecret,
        }}
      />
    </PageContainer>
  );
}
