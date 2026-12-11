import type { ReactNode } from "react";
import { getPortalIndex } from "~/lib/portal/listings";
import { PortalSearchProvider } from "./search-context";

/**
 * Server entry point for portal search. Wrap any page — the portal, the
 * product landing page, anything else — and every search bar, chip row and
 * carousel inside works off the same cached directory:
 *
 * ```tsx
 * <PortalSearchRoot>
 *   <PortalSearchBar />
 *   <PortalListingRail title="Istaknuto" />
 * </PortalSearchRoot>
 * ```
 */
export async function PortalSearchRoot({ children }: { children: ReactNode }) {
  const index = await getPortalIndex();
  return <PortalSearchProvider index={index}>{children}</PortalSearchProvider>;
}
