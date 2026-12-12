import Link from "next/link";
import { PageHeader } from "~/components/admin/page/PageHeader";
import {
  SettingsOverview,
  type SettingsSummaryRow,
  type SettingsSummarySection,
} from "~/components/admin/settings/SettingsOverview";
import { SLOT_MODE_OPTIONS } from "~/components/admin/location-settings/slot-modes";
import { SetupWizardToggle } from "~/components/setup-wizard/SetupWizardToggle";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Progress } from "~/components/ui/progress";
import { navCapabilities } from "~/lib/admin/capabilities";
import {
  SETTINGS_SECTION_LABELS,
  visibleNavGroups,
} from "~/lib/admin/navigation";
import { openingHoursSummary } from "~/lib/admin/opening-hours-summary";
import { adminPath } from "~/lib/admin/routes";
import {
  BRAND_FONT_LABELS,
  brandIdentityFromSettings,
} from "~/lib/branding/identity";
import { durationLabel, plural } from "~/lib/dashboard/labels";
import { emailAutomationFromSettings } from "~/lib/email/automation";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";
import { SETUP_WIZARD_PATH } from "~/lib/setup-wizard/paths";
import { getSetupWizardSummary } from "~/lib/setup-wizard/status";
import {
  WAITLIST_MODE_LABELS,
  responseWindowLabel,
} from "~/lib/waitlist/settings";

/**
 * How the business is set up right now, one row per setting, each opening
 * its page. The same registry as the menu decides which rows a person sees.
 */
export default async function SettingsPage() {
  const context = await getDashboardPageContext();
  const businessId = context.business.id;
  const location = context.activeLocation;
  const href = (path: string) =>
    adminPath(context.business.slug, location?.slug ?? "all", path);
  const visible = new Map(
    (
      visibleNavGroups(navCapabilities(context)).find(
        (group) => group.id === "postavke",
      )?.destinations ?? []
    ).map((destination) => [destination.id, destination]),
  );

  const [wizard, settings, memberships, place] = await Promise.all([
    getSetupWizardSummary(context),
    prisma.businessSettings.findUnique({
      where: { businessId },
      select: {
        legalName: true,
        oib: true,
        currency: true,
        brandColors: true,
        brandFontFamily: true,
        brandLogoUrl: true,
        emailAutomation: true,
        widgetSeenAt: true,
        widgetSeenOrigin: true,
      },
    }),
    prisma.businessMembership.findMany({
      where: { businessId, status: "ACTIVE" },
      select: {
        businessRole: true,
        locationMemberships: {
          where: { status: "ACTIVE" },
          select: { role: true },
        },
      },
    }),
    location
      ? prisma.location.findUnique({
          where: { id: location.id },
          select: {
            addressLine1: true,
            city: true,
            contactPhone: true,
            openingHours: true,
            closures: {
              where: { endsAt: { gt: new Date() } },
              select: { id: true },
            },
            settings: true,
          },
        })
      : null,
  ]);

  const owners = memberships.filter((m) => m.businessRole === "OWNER").length;
  const managers = memberships.filter(
    (m) =>
      m.businessRole !== "OWNER" &&
      m.locationMemberships.some((lm) => lm.role === "MANAGER"),
  ).length;
  const others = memberships.length - owners - managers;
  const automation = emailAutomationFromSettings(
    settings ?? { emailAutomation: null },
  );
  const rules = place?.settings;
  const brand = brandIdentityFromSettings({
    brandColors: settings?.brandColors ?? null,
    brandFontFamily: settings?.brandFontFamily ?? "POPPINS",
    brandLogoUrl: settings?.brandLogoUrl ?? null,
  });

  const row = (
    id: string,
    summary: string,
    extra: Partial<SettingsSummaryRow> = {},
  ): SettingsSummaryRow[] => {
    const destination = visible.get(id);
    return destination
      ? [
          {
            label: destination.label,
            href: href(destination.path),
            summary,
            keywords: destination.keywords,
            ...extra,
          },
        ]
      : [];
  };
  const locationRow = (
    path: string,
    label: string,
    summary: string,
    extra: Partial<SettingsSummaryRow> = {},
  ): SettingsSummaryRow => ({ label, href: href(path), summary, ...extra });

  const sections: SettingsSummarySection[] = [
    {
      title: SETTINGS_SECTION_LABELS.poslovanje,
      rows: [
        ...row(
          "business-profile",
          [
            settings?.legalName ?? context.business.name,
            settings?.oib && `OIB ${settings.oib}`,
            settings?.currency,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
        ...row(
          "brand",
          `${brand.colors.length} ${plural(brand.colors.length, "boja", "boje", "boja")} · ${BRAND_FONT_LABELS[brand.fontFamily]}`,
          brand.logoUrl
            ? {}
            : { badge: { label: "Logotip nije dodan", variant: "warn" } },
        ),
        ...row(
          "permissions",
          [
            `${owners} ${plural(owners, "vlasnik", "vlasnika", "vlasnika")}`,
            managers &&
              `${managers} ${plural(managers, "voditelj", "voditelja", "voditelja")}`,
            others &&
              `${others} ${plural(others, "djelatnik", "djelatnika", "djelatnika")}`,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      ],
    },
    ...(location && place && visible.has("location-settings")
      ? [
          {
            title: `Lokacija ${location.name}`,
            rows: [
              locationRow(
                "postavke/lokacija/podaci",
                "Podaci i kontakt",
                [
                  [place.addressLine1, place.city].filter(Boolean).join(", "),
                  place.contactPhone,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Adresa i kontakt nisu uneseni",
              ),
              locationRow(
                "postavke/lokacija/radno-vrijeme",
                "Radno vrijeme",
                `${openingHoursSummary(place.openingHours)}${place.closures.length ? ` · ${place.closures.length} ${plural(place.closures.length, "zatvaranje", "zatvaranja", "zatvaranja")}` : ""}`,
              ),
              locationRow(
                "postavke/lokacija/pravila",
                "Pravila rezervacija",
                rules
                  ? `Do ${rules.bookingHorizonDays} dana unaprijed · najkasnije ${durationLabel(rules.minimumLeadMinutes)} prije`
                  : "Zadana pravila",
              ),
              locationRow(
                "postavke/lokacija/ponuda-termina",
                "Ponuda termina",
                SLOT_MODE_OPTIONS.find(
                  (option) =>
                    option.value === (rules?.onlineBookingSlotMode ?? "ALL"),
                )?.title ?? "",
              ),
              locationRow(
                "postavke/lokacija/otkazivanje",
                "Otkazivanje",
                rules?.clientCancellationEnabled === false
                  ? "Otkazuje samo salon"
                  : `Klijent otkazuje sam, do ${durationLabel(rules?.clientCancellationCutoffMinutes ?? 1440)} prije`,
              ),
              locationRow(
                "postavke/lokacija/lista-cekanja",
                "Pravila liste čekanja",
                rules?.waitlistEnabled
                  ? `${WAITLIST_MODE_LABELS[rules.waitlistMode].name} · rok ${responseWindowLabel(rules.waitlistResponseMinutes)}`
                  : "Klijenti se ne mogu prijaviti online",
                {
                  badge: rules?.waitlistEnabled
                    ? { label: "Uključena", variant: "ok" }
                    : { label: "Isključena", variant: "neutral" },
                },
              ),
            ],
          },
        ]
      : []),
    {
      title: "Klijenti i online rezervacije",
      rows: [
        ...row(
          "email",
          [
            automation.sendBookingConfirmed && "Potvrda",
            automation.sendBookingReminder &&
              `podsjetnik ${durationLabel(automation.reminderLeadMinutes)} prije`,
            automation.notifyOnCancelByDefault && "otkazivanje",
          ]
            .filter(Boolean)
            .join(", ") || "Automatske poruke su isključene",
        ),
        ...row(
          "booking-appearance",
          visible.get("booking-appearance")?.description ?? "",
        ),
        ...row(
          "widget",
          settings?.widgetSeenAt && settings.widgetSeenOrigin
            ? `${new URL(settings.widgetSeenOrigin).host} · zadnje učitavanje ${settings.widgetSeenAt.toLocaleDateString("hr-HR")}`
            : "Widget se još nije učitao ni na jednoj web stranici",
          {
            badge: settings?.widgetSeenAt
              ? { label: "Instaliran", variant: "ok" }
              : { label: "Nije instaliran", variant: "warn" },
          },
        ),
      ],
    },
  ].filter((section) => section.rows.length > 0);

  return (
    <>
      <PageHeader
        destination="all-settings"
        description="Kako je vaše poslovanje trenutno postavljeno. Kliknite red za izmjenu."
      />
      {wizard?.active ? (
        <Card className="flex flex-wrap items-center gap-4 px-5 py-4">
          <div className="min-w-56 flex-1">
            <p className="text-sm font-medium">
              Vodič za postavljanje · {wizard.resolvedTasks} od{" "}
              {wizard.totalTasks}
            </p>
            <Progress
              value={(wizard.resolvedTasks / wizard.totalTasks) * 100}
              aria-label="Napredak vodiča"
              className="mt-2 h-1.5 bg-muted"
            />
          </div>
          <Button asChild variant="outline">
            <Link href={href(SETUP_WIZARD_PATH)}>Nastavi vodič</Link>
          </Button>
        </Card>
      ) : (
        wizard && (
          <SetupWizardToggle
            active={wizard.active}
            completed={wizard.state.completedAt !== null}
            href={href(SETUP_WIZARD_PATH)}
          />
        )
      )}
      <SettingsOverview sections={sections} />
      {!location && visible.has("location-settings") && (
        <p className="text-sm text-muted-foreground">
          Za postavke lokacije odaberite lokaciju u gornjem desnom kutu.
        </p>
      )}
    </>
  );
}
