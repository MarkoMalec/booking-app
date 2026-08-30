import { EmailTemplateEditor } from "~/components/admin/EmailTemplateEditor";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { emailAutomationFromSettings } from "~/lib/email/automation";
import { emailTemplateSettingsFromSettings } from "~/lib/email/design";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { prisma } from "~/lib/prisma";

export default async function EmailTemplatesPage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          E-mail predloške uređuje vlasnik
        </h1>
        <p className="mt-2 text-muted-foreground">
          Predlošci vrijede za cijelo poslovanje i sve lokacije.
        </p>
      </div>
    );
  }

  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { businessId: context.business.id },
    select: {
      brandColors: true,
      brandFontFamily: true,
      brandLogoUrl: true,
      emailDesign: true,
      emailTemplates: true,
      emailAutomation: true,
    },
  });

  return (
    <EmailTemplateEditor
      initialValue={emailTemplateSettingsFromSettings(settings)}
      initialAutomation={emailAutomationFromSettings(settings)}
      brandIdentity={brandIdentityFromSettings(settings)}
      identityHref={adminPath(
        context.business.slug,
        context.activeLocation?.slug ?? "all",
        "postavke/poslovanje/identitet",
      )}
    />
  );
}

export const dynamic = "force-dynamic";
