import Link from "next/link";
import { AppSidebar } from "~/components/app-sidebar";
import { SlothWordmark } from "~/components/admin/SlothWordmark";
import { adminPath } from "~/lib/admin/routes";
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
import {
  CommandPaletteIconTrigger,
  CommandPaletteProvider,
} from "~/components/admin/command-palette";
import { ThemeProvider } from "~/components/theme-provider";
import { getDashboardPageContext } from "~/lib/location/context";
import { auth } from "~/server/auth";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { PlanStatusBanner } from "~/components/billing/PlanStatusBanner";
import { getSetupWizardSummary } from "~/lib/setup-wizard/status";
import { activeNotificationLocationIds } from "~/lib/notifications/access";
import { countUnseenNotificationFailures } from "~/lib/notifications/failures";
import { prisma } from "~/lib/prisma";
import { navCapabilities } from "~/lib/admin/capabilities";
import { settingsNavigation } from "~/lib/admin/settingsNav";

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

  const [notificationFailureCount, account] = await Promise.all([
    countUnseenNotificationFailures(context.business.id, notificationLocations),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { twoFactorEnabledAt: true },
    }),
  ]);

  // Resolved once, then handed to every menu: the sidebar and the command
  // palette must never disagree about what this person is allowed to open.
  const capabilities = navCapabilities(context);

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
            <CommandPaletteProvider
              businessSlug={context.business.slug}
              locations={context.locations}
              canUseAllLocations={canUseAllLocations}
              capabilities={capabilities}
            >
              <AppSidebar
                user={session.user}
                businessSlug={context.business.slug}
                businessName={context.business.name}
                locations={context.locations}
                canUseAllLocations={canUseAllLocations}
                capabilities={capabilities}
                settingsNav={settingsNavigation(context)}
                twoFactorEnabled={!!account?.twoFactorEnabledAt}
                waitlistOpenCount={waitlistOpenCount}
                notificationFailureCount={notificationFailureCount}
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
              <SidebarInset className="max-w-full min-w-0 overflow-hidden">
                {/* Phones: a quiet app bar with the logo and search; navigation
                    lives in the island at the bottom. */}
                <header className="flex h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b border-border/60 bg-background pt-[env(safe-area-inset-top)] lg:h-16 lg:border-b-0 lg:bg-transparent lg:pt-0">
                  <div className="flex min-w-0 flex-1 items-center gap-2 px-4">
                    <SidebarTrigger className="-ml-1 size-7 shrink-0 max-lg:hidden" />
                    <Separator
                      orientation="vertical"
                      className="h-4 shrink-0 max-lg:hidden"
                    />
                    {/* Phones show the brand, linking home; the page names itself
                        in its own header just below. */}
                    <Link
                      href={adminPath(
                        context.business.slug,
                        context.activeLocation?.slug ?? "all",
                      )}
                      aria-label="sloth — Pregled"
                      className="flex-1 lg:hidden"
                    >
                      <SlothWordmark className="w-fit text-2xl text-primary" />
                    </Link>
                    <BreadcrumbNavigation className="min-w-0 flex-1 max-lg:hidden lg:ml-5" />
                    <CommandPaletteIconTrigger className="-mr-1 lg:hidden" />
                  </div>
                </header>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-clip overflow-y-auto overscroll-y-contain px-4 pt-4 pb-[calc(1rem+var(--island-space))] md:pt-2">
                  <PlanStatusBanner
                    businessId={context.business.id}
                    userId={session.user.id}
                  />
                  {children}
                </div>
              </SidebarInset>
            </CommandPaletteProvider>
          </SidebarProvider>
        </TaskCenterProvider>
        <Toaster />
      </ThemeProvider>
    </SessionProvider>
  );
}
