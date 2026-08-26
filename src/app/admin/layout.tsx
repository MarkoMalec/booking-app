import { type Metadata } from "next";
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
import { EdgeStoreProvider } from "~/lib/edgestore";
import { ThemeProvider } from "~/components/theme-provider";
import { getDashboardPageContext } from "~/lib/location/context";
import { auth } from "~/server/auth";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Booking App poslovni dashboard",
};

export default async function DashboardLayout({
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

  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        disableTransitionOnChange
        enableSystem
      >
        <EdgeStoreProvider>
          <SidebarProvider>
            <AppSidebar
              user={session.user}
              businessName={context.business.name}
              locations={context.locations}
              activeLocationId={context.activeLocation?.id ?? null}
              canUseAllLocations={canUseAllLocations}
              canManageTeam={hasAtAnyLocation(PERMISSIONS.WORKERS_VIEW)}
              canManageSchedules={hasAtAnyLocation(
                PERMISSIONS.SCHEDULES_MANAGE,
              )}
              canViewClients={hasAtAnyLocation(PERMISSIONS.CLIENTS_VIEW)}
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
            />
            <SidebarInset>
              <header className="flex h-16 shrink-0 items-center gap-2">
                <div className="flex items-center gap-2 px-4">
                  <SidebarTrigger className="-ml-1" />
                  <Separator orientation="vertical" className="mr-2 h-4" />
                  <BreadcrumbNavigation className="ml-7" />
                </div>
              </header>
              <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
                {children}
              </div>
            </SidebarInset>
          </SidebarProvider>
          <Toaster />
        </EdgeStoreProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
