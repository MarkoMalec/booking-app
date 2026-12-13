import { notFound } from "next/navigation";
import Link from "next/link";
import { SetupWizard } from "~/components/setup-wizard/SetupWizard";
import type { WizardData, WizardWorker } from "~/components/setup-wizard/types";
import { Button } from "~/components/ui/button";
import { adminPath } from "~/lib/admin/routes";
import { brandIdentityFromSettings } from "~/lib/branding/identity";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import {
  activeWorkerWhere,
  canUseSetupWizard,
  getSetupWizardBoard,
  setupWizardLocation,
} from "~/lib/setup-wizard/status";
import { normalizeWeek } from "~/lib/setup-wizard/week";

/**
 * "Vodič za postavljanje".
 *
 * Everything nine steps need is loaded here, once, and handed down as plain
 * data. Each step then saves through the very endpoint its matching settings
 * page uses — the guide owns no write path of its own beyond remembering where
 * the owner is in it.
 */
export default async function SetupWizardPage() {
  const context = await getDashboardPageContext();
  if (!canUseSetupWizard(context)) notFound();

  const location = setupWizardLocation(context);
  const businessId = context.business.id;
  const adminBase = adminPath(
    context.business.slug,
    context.activeLocation?.slug ?? location?.slug ?? "all",
  );

  if (!location) {
    return (
      <EmptyState
        title="Vodič treba lokaciju"
        body="Radno vrijeme i smjene uvijek pripadaju jednoj lokaciji. Odaberite lokaciju u izborniku na vrhu bočne navigacije."
      />
    );
  }

  // The measured board, not the cheap sidebar summary: this page is reachable
  // from the settings toggle even while the guide is switched off, and every
  // step would otherwise render as unfinished.
  const summary = await getSetupWizardBoard(context);
  if (!summary) notFound();

  const [locationRow, settings, services, workers] = await Promise.all([
    prisma.location.findUniqueOrThrow({
      relationLoadStrategy: "join",
      where: { id: location.id },
      select: {
        id: true,
        name: true,
        slug: true,
        addressLine1: true,
        addressLine2: true,
        postalCode: true,
        city: true,
        countryCode: true,
        contactEmail: true,
        contactPhone: true,
        timezone: true,
        publicBookingEnabled: true,
        settings: true,
        openingHours: {
          orderBy: { dayOfWeek: "asc" },
          select: {
            dayOfWeek: true,
            opensAt: true,
            closesAt: true,
            isClosed: true,
          },
        },
        closures: {
          where: { endsAt: { gt: new Date() } },
          orderBy: { startsAt: "asc" },
          select: { startsAt: true, endsAt: true, reason: true },
        },
      },
    }),
    prisma.businessSettings.findUniqueOrThrow({
      where: { businessId },
      select: {
        businessName: true,
        businessType: true,
        contactEmail: true,
        contactPhone: true,
        address: true,
        currency: true,
        legalName: true,
        oib: true,
        vatId: true,
        registeredAddress: true,
        billingAddress: true,
        brandColors: true,
        brandFontFamily: true,
        brandLogoUrl: true,
      },
    }),
    prisma.service.findMany({
      where: { businessId, archivedAt: null },
      orderBy: [{ name: "asc" }],
      select: { id: true, name: true, duration: true, price: true },
    }),
    prisma.worker.findMany({
      relationLoadStrategy: "join",
      where: activeWorkerWhere(businessId, location.id),
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        user: { select: { id: true, name: true, email: true, image: true } },
        services: {
          select: {
            serviceId: true,
            customDuration: true,
            customPrice: true,
          },
        },
        shifts: {
          where: { locationId: location.id },
          orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }],
          select: {
            dayOfWeek: true,
            startsAt: true,
            endsAt: true,
            recurrenceKind: true,
            recurrenceInterval: true,
            effectiveFrom: true,
            effectiveTo: true,
          },
        },
      },
    }),
  ]);

  const locationSettings = locationRow.settings;
  if (!locationSettings) notFound();

  const data: WizardData = {
    businessName: settings.businessName,
    currency: settings.currency,
    location: {
      id: locationRow.id,
      name: locationRow.name,
      slug: locationRow.slug,
      publicBookingEnabled: locationRow.publicBookingEnabled,
    },
    locationBase: {
      name: locationRow.name,
      addressLine1: locationRow.addressLine1 ?? "",
      addressLine2: locationRow.addressLine2 ?? "",
      postalCode: locationRow.postalCode ?? "",
      city: locationRow.city ?? "",
      countryCode: locationRow.countryCode,
      contactEmail: locationRow.contactEmail ?? "",
      contactPhone: locationRow.contactPhone ?? "",
      timezone: locationRow.timezone,
      publicBookingEnabled: locationRow.publicBookingEnabled,
    },
    bookingPath: `/book/${encodeURIComponent(context.business.slug)}/${encodeURIComponent(locationRow.slug)}`,
    openingHours: normalizeWeek(locationRow.openingHours),
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      duration: service.duration,
      price: service.price,
    })),
    workers: workers.map((worker): WizardWorker => {
      const weekly = worker.shifts.filter(
        (shift) => shift.recurrenceKind === "WEEKLY",
      );
      const byDay = new Map<number, { startsAt: string; endsAt: string }>();
      let duplicateDay = false;
      for (const shift of weekly) {
        if (shift.dayOfWeek === null) continue;
        if (byDay.has(shift.dayOfWeek)) duplicateDay = true;
        else
          byDay.set(shift.dayOfWeek, {
            startsAt: shift.startsAt,
            endsAt: shift.endsAt,
          });
      }
      // Seven open/closed rows cannot express a fortnightly rota, a shift that
      // expires, or two shifts in one day, so those schedules are declared
      // out of scope rather than quietly flattened on the next save.
      const hasAdvancedSchedule =
        duplicateDay ||
        worker.shifts.some(
          (shift) =>
            shift.recurrenceKind !== "WEEKLY" ||
            shift.recurrenceInterval !== 1 ||
            shift.effectiveFrom !== null ||
            shift.effectiveTo !== null ||
            shift.dayOfWeek === null,
        );

      return {
        id: worker.id,
        name: worker.user.name ?? worker.user.email ?? "Djelatnik",
        email: worker.user.email,
        image: worker.user.image,
        isSelf: worker.user.id === context.actor.userId,
        services: worker.services.map((entry) => ({
          serviceId: entry.serviceId,
          customDuration: entry.customDuration,
          customPrice: entry.customPrice,
        })),
        week: normalizeWeek(
          [...byDay.entries()].map(([dayOfWeek, hours]) => ({
            dayOfWeek,
            opensAt: hours.startsAt,
            closesAt: hours.endsAt,
            isClosed: false,
          })),
        ),
        shiftCount: worker.shifts.length,
        hasAdvancedSchedule,
      };
    }),
    canAddSelf: !workers.some(
      (worker) => worker.user.id === context.actor.userId,
    ),
    profile: {
      businessName: settings.businessName,
      businessType: settings.businessType,
      contactEmail: settings.contactEmail ?? "",
      contactPhone: settings.contactPhone ?? "",
      address: settings.address ?? "",
      currency: settings.currency,
      legalName: settings.legalName ?? "",
      oib: settings.oib ?? "",
      vatId: settings.vatId ?? "",
      registeredAddress: settings.registeredAddress ?? "",
      billingAddress: settings.billingAddress ?? "",
    },
    identity: brandIdentityFromSettings(settings),
  };

  return (
    <SetupWizard
      data={data}
      steps={summary.steps}
      state={summary.state}
      adminBase={adminBase}
      active={summary.active}
    />
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto w-full max-w-3xl rounded-2xl border border-dashed p-10 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-muted-foreground">{body}</p>
      <Button className="mt-6" render={<Link href="/admin" />} nativeButton={false}>Natrag na nadzornu ploču</Button>
    </div>
  );
}

export const dynamic = "force-dynamic";
