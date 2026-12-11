import type { ReactNode } from "react";
import { PortalFooter } from "~/components/portal/portal-footer";
import { PortalSearchRoot } from "~/components/portal/search-root";

/**
 * The public portal. Kept in its own route group with its own data layer
 * (`~/lib/portal`) so it can move to a separate deployment (multi-zones)
 * without touching the dashboard.
 */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="portal-theme flex min-h-screen flex-col bg-sloth-cream text-sloth-ink">
      <PortalSearchRoot>
        <div className="flex-1">{children}</div>
        <PortalFooter />
      </PortalSearchRoot>
    </div>
  );
}
