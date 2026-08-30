import { AppointmentNotificationProvider } from "~/components/admin/notifications";
import { emailAutomationFromSettings } from "~/lib/email/automation";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function LocationDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const context = await getDashboardPageContext();
  const settings = await prisma.businessSettings.findUnique({
    where: { businessId: context.business.id },
    select: { emailAutomation: true },
  });

  return (
    <AppointmentNotificationProvider
      notifyOnCancelByDefault={
        emailAutomationFromSettings(settings ?? { emailAutomation: null })
          .notifyOnCancelByDefault
      }
    >
      {children}
    </AppointmentNotificationProvider>
  );
}
