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
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          E-mail poruke uređuje vlasnik
        </h1>
        <p className="mt-2 text-muted-foreground">
          Poruke vrijede za cijelo poslovanje i sve lokacije.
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
    <EmailSettingsProvider
      initialValue={emailTemplateSettingsFromSettings(settings)}
      initialAutomation={emailAutomationFromSettings(settings)}
    >
      <div className="mx-auto w-full min-w-0 max-w-[1400px] space-y-6 pb-12">
        <header>
          <p className="text-sm font-medium text-primary">
            Postavke poslovanja
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            E-mail poruke
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            Što sustav šalje klijentima, kako te poruke izgledaju i kada odlaze.
            Sve troje se sprema zajedno.
          </p>
        </header>
        <EmailSettingsNav />
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(420px,0.95fr)]">
          <main className="min-w-0">{children}</main>
          <aside className="min-w-0">{preview}</aside>
        </div>
        <EmailSettingsSaveBar />
        {modal}
      </div>
    </EmailSettingsProvider>
  );
}
