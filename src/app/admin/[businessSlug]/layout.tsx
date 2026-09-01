import { AppSidebar } from "~/components/app-sidebar";
import BreadcrumbNavigation from "~/lib/breadcrumbs";
import { Separator } from "~/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "~/components/ui/sidebar";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "react-hot-toast";
import { TaskCenterProvider } from "~/components/task-center";
import { ThemeProvider } from "~/components/theme-provider";
import { getDashboardPageContext } from "~/lib/location/context";
import { auth } from "~/server/auth";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { PlanStatusBanner } from "~/components/billing/PlanStatusBanner";
import { getSetupWizardSummary } from "~/lib/setup-wizard/status";
import {
  activeNotificationLocationIds,
  notificationLocationIds,
} from "~/lib/notifications/access";
import { countUnseenNotificationFailures } from "~/lib/notifications/failures";
import { prisma } from "~/lib/prisma";

export default async function BusinessDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const context = await getDashboardPageContext();
  const session = await auth();
  if (!session?.user) return null;
  const canUseAllLocations =
    context.actor.businessRole === "OWNER" ||
    context.actor.locationMemberships.some(
      (membership) => membership.role === "MANAGER",
    );
  const hasAtAnyLocation = (permission: Parameters<typeof hasPermission>[1]) =>
    context.locations.some((location) =>
      hasPermission(context.actor, permission, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    );

  const canViewWaitlist = hasAtAnyLocation(PERMISSIONS.WAITLIST_VIEW);
  const notificationLocations = activeNotificationLocationIds(context);
  // Null whenever the guide has no business being in this menu: finished,
  // switched off, or the reader is not the person who sets the business up.
  const wizard = await getSetupWizardSummary(context);
  const waitlistOpenCount = canViewWaitlist
    ? await prisma.waitlistEntry.count({
        where: {
          businessId: context.business.id,
          status: { in: ["ACTIVE", "OFFERED"] },
          ...(context.activeLocation
            ? { locationId: context.activeLocation.id }
            : { locationId: { in: context.locations.map(({ id }) => id) } }),
        },
      })
    : 0;

  const notificationFailureCount = await countUnseenNotificationFailures(
    context.business.id,
    notificationLocations,
  );

  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        disableTransitionOnChange
        enableSystem
      >
        <TaskCenterProvider>
          <SidebarProvider className="dashboard-theme h-svh overflow-hidden">
            <AppSidebar
              user={session.user}
              businessSlug={context.business.slug}
              businessName={context.business.name}
              locations={context.locations}
              canUseAllLocations={canUseAllLocations}
              canManageTeam={hasAtAnyLocation(PERMISSIONS.WORKERS_VIEW)}
              canManageSchedules={hasAtAnyLocation(
                PERMISSIONS.SCHEDULES_MANAGE,
              )}
              canViewClients={hasAtAnyLocation(PERMISSIONS.CLIENTS_VIEW)}
              canViewWaitlist={canViewWaitlist}
              waitlistOpenCount={waitlistOpenCount}
              canViewNotifications={notificationLocationIds(context).length > 0}
              notificationFailureCount={notificationFailureCount}
              canManageSettings={hasAtAnyLocation(
                PERMISSIONS.LOCATION_SETTINGS_MANAGE,
              )}
              canManageServices={hasAtAnyLocation(PERMISSIONS.SERVICES_MANAGE)}
              canManageBusinessSettings={hasPermission(
                context.actor,
                PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
                { businessId: context.business.id },
              )}
              canManageLocations={
                hasAtAnyLocation(PERMISSIONS.LOCATION_SETTINGS_MANAGE) ||
                hasPermission(context.actor, PERMISSIONS.LOCATIONS_CREATE, {
                  businessId: context.business.id,
                })
              }
              canManagePermissions={hasAtAnyLocation(
                PERMISSIONS.PERMISSIONS_MANAGE,
              )}
              canManageTransfers={hasAtAnyLocation(
                PERMISSIONS.TRANSFERS_CREATE,
              )}
              setupWizard={
                wizard?.active
                  ? {
                      requiredRemaining: wizard.requiredRemaining,
                      resolvedTasks: wizard.resolvedTasks,
                      totalTasks: wizard.totalTasks,
                    }
                  : null
              }
            />
            {/*
            The shell is exactly one viewport tall and never scrolls: the page
            scrolls inside the inset instead, so the rounded frame and the
            sidebar stay put no matter how long a page gets. `overflow-hidden`
            here is what makes `rounded-xl` actually clip that scrolling
            content; the scroll container itself is the div below.
          */}
            <SidebarInset className="min-w-0 max-w-full overflow-hidden">
              <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background lg:h-16 lg:border-b-0 lg:bg-transparent">
                <div className="flex min-w-0 flex-1 items-center gap-2 px-3 sm:px-4">
                  <SidebarTrigger className="-ml-1 size-9 shrink-0 lg:size-7" />
                  <Separator orientation="vertical" className="h-4 shrink-0" />
                  <BreadcrumbNavigation className="min-w-0 flex-1 lg:ml-5" />
                </div>
              </header>
              {/*
              `min-w-0` is what stops wide children (tables, planner grids, code
              blocks) from stretching this flex item; `overflow-x-clip` — not
              `hidden` — keeps them from scrolling the shell sideways while
              leaving `overflow-y: auto` as the one scrollport on the page, so
              sticky panels inside dashboard pages still stick.
            */}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-clip px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-0 sm:px-4">
                <PlanStatusBanner
                  businessId={context.business.id}
                  userId={session.user.id}
                />
                {children}
              </div>
            </SidebarInset>
          </SidebarProvider>
        </TaskCenterProvider>
        <Toaster />
      </ThemeProvider>
    </SessionProvider>
  );
}
