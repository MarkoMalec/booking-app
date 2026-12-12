import { PageHeader } from "~/components/admin/page/PageHeader";
import { EmailSettingsNav } from "~/components/admin/email-settings/EmailSettingsNav";
import { EmailSettingsProvider } from "~/components/admin/email-settings/context";
import { EmailSettingsSaveBar } from "~/components/admin/email-settings/SaveBar";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { emailAutomationFromSettings } from "~/lib/email/automation";
import { emailTemplateSettingsFromSettings } from "~/lib/email/design";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

/**
 * The e-mail section: three pages, one record, one Save.
 *
 * `preview` is a parallel route rather than part of each page, because the
 * panel next to the form is not the same thing on every tab: on "Automatske
 * poruke" the useful companion is what a client actually receives and when,
 * not a rendered message. Every route in the section names its own panel —
 * a slot that does not match keeps whatever it was showing before, which is
 * how the timeline once stayed put on top of the template tab.
 *
 * `modal` carries an intercepted route: the location's waiting-list rules,
 * which belong to another section but answer a question asked on the
 * automation tab, opened over this page so the unsaved draft survives.
 */
export default async function EmailSettingsLayout({
  children,
  preview,
  modal,
}: {
  children: React.ReactNode;
  preview: React.ReactNode;
  modal: React.ReactNode;
}) {
  const context = await getDashboardPageContext();

  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <PageHeader
        destination="email"
        description="E-mail poruke uređuje vlasnik; vrijede za sve lokacije."
      />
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
    <EmailSettingsProvider
      initialValue={emailTemplateSettingsFromSettings(settings)}
      initialAutomation={emailAutomationFromSettings(settings)}
    >
      <PageHeader
        destination="email"
        description="Što sustav sam šalje klijentima i kada."
      />
      <EmailSettingsNav />
      {/* The preview sits beside the form only where there is room for both. */}
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="min-w-0">{children}</div>
        <aside className="min-w-0">{preview}</aside>
      </div>
      <EmailSettingsSaveBar />
      {modal}
    </EmailSettingsProvider>
  );
}
