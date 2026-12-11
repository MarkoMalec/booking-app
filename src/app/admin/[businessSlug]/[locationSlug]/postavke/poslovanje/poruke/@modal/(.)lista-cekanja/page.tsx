import { RouteModal } from "~/components/admin/RouteModal";
import { WaitlistForm } from "~/components/admin/location-settings/WaitlistForm";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { prisma } from "~/lib/prisma";
import {
  waitlistSettingsFrom,
  WAITLIST_SETTINGS_SELECT,
} from "~/lib/waitlist/settings";

/**
 * The location's waiting-list rules, intercepted over the e-mail settings.
 *
 * "Which messages go out" and "when do we offer a freed slot" are one question
 * split across two scopes — the business owns the messages, the location owns
 * the timing — and answering it used to mean leaving the page and losing
 * whatever was unsaved on it. Intercepted, the e-mail draft behind the dialog
 * stays exactly where it was.
 *
 * It hangs off a URL of this section rather than intercepting the settings
 * page directly: an interception covers the whole subtree of the segment that
 * declares the slot, so pointing it at `/postavke/lokacija/lista-cekanja`
 * would have turned the sidebar's own entry for that page into a dialog
 * whenever the reader happened to be anywhere in the e-mail settings.
 */
export default async function WaitlistSettingsModal({
  params,
}: {
  params: Promise<{ businessSlug: string; locationSlug: string }>;
}) {
  const { businessSlug, locationSlug } = await params;
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  const fullPageHref = adminPath(
    businessSlug,
    locationSlug,
    "postavke/lokacija/lista-cekanja",
  );
  const allowed =
    !!location &&
    hasPermission(context.actor, PERMISSIONS.LOCATION_SETTINGS_MANAGE, {
      businessId: context.business.id,
      locationId: location.id,
    });
  const settings = allowed
    ? await prisma.locationSettings.findUniqueOrThrow({
        where: { locationId: location.id },
        select: WAITLIST_SETTINGS_SELECT,
      })
    : null;

  return (
    <RouteModal
      title="Lista čekanja"
      description={
        location
          ? `Vrijedi za lokaciju ${location.name}. Sprema se odvojeno od e-mail postavki.`
          : undefined
      }
      fullPageHref={fullPageHref}
    >
      {settings ? (
        <WaitlistForm
          initial={waitlistSettingsFrom(settings)}
          entitled={context.entitlements.features.waitlist}
          automationHref={adminPath(
            businessSlug,
            locationSlug,
            "postavke/poslovanje/poruke/automatizacija",
          )}
          embedded
        />
      ) : (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">
            {location ? "Nemate pristup" : "Odaberite lokaciju"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {location
              ? "Postavke liste čekanja uređuje vlasnik ili voditelj lokacije."
              : "Lista čekanja se podešava po lokaciji. Odaberite je u izborniku na vrhu bočne navigacije."}
          </p>
        </div>
      )}
    </RouteModal>
  );
}

export const dynamic = "force-dynamic";
