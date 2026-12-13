"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Code2, MousePointerClick, Palette } from "lucide-react";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { SettingsSaveBar } from "~/components/admin/settings/SettingsSaveBar";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useIsMobile } from "~/lib/hooks/use-mobile";
import type { PublicBookingAppearanceDto } from "~/lib/public-booking/contracts";
import {
  bookingAppearanceSchema,
  type BookingColorOverrides,
} from "~/lib/public-booking/appearance";
import {
  widgetConfigSchema,
  widgetInstallSnippet,
  WIDGET_TABS,
  type WidgetConfig,
  type WidgetTab,
} from "~/lib/public-booking/widgetConfig";
import { AppearancePanel } from "./AppearancePanel";
import { DisplayPanel } from "./DisplayPanel";
import { InstallPanel } from "./InstallPanel";
import { WidgetSitePreview } from "./WidgetSitePreview";

const TAB_LABELS: Record<WidgetTab, { label: string; icon: typeof Palette }> = {
  izgled: { label: "Izgled forme", icon: Palette },
  prikaz: { label: "Prikaz", icon: MousePointerClick },
  instalacija: { label: "Instalacija", icon: Code2 },
};

type Appearance = PublicBookingAppearanceDto;
type AppearanceDraft = { value: Appearance; overrides: BookingColorOverrides };

/**
 * One page for everything the booking widget is: how the form looks, how it
 * shows on the website, and the code. Izgled and Prikaz share one save bar and
 * one live preview, which runs the real widget in a stand-in website.
 */
export function BookingWidgetSettings({
  initialTab,
  businessName,
  businessSlug,
  appOrigin,
  locations,
  appearance: initialAppearance,
  identityDefaults,
  identityPath,
  config: initialConfig,
  seen,
}: {
  initialTab: WidgetTab;
  businessName: string;
  businessSlug: string;
  appOrigin: string;
  locations: Array<{ id: string; name: string; slug: string }>;
  appearance: AppearanceDraft;
  identityDefaults: Appearance;
  identityPath: string;
  config: WidgetConfig;
  seen: { at: string; host: string } | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<WidgetTab>(initialTab);
  const [appearance, setAppearance] = useState(initialAppearance);
  const [savedAppearance, setSavedAppearance] = useState(initialAppearance);
  const [config, setConfig] = useState(initialConfig);
  const [savedConfig, setSavedConfig] = useState(initialConfig);
  const [saving, setSaving] = useState(false);

  const appearanceDirty =
    JSON.stringify(appearance) !== JSON.stringify(savedAppearance);
  const configDirty = JSON.stringify(config) !== JSON.stringify(savedConfig);
  const appearanceCheck = bookingAppearanceSchema.safeParse(appearance.value);
  const configCheck = widgetConfigSchema.safeParse(config);
  const error = !appearanceCheck.success
    ? (appearanceCheck.error.issues[0]?.message ?? "Provjerite boje.")
    : !configCheck.success
      ? (configCheck.error.issues[0]?.message ?? "Provjerite prikaz.")
      : null;

  const changeTab = (next: WidgetTab) => {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  };

  const save = async () => {
    if (!appearanceCheck.success || !configCheck.success) return;
    setSaving(true);
    try {
      if (appearanceDirty) {
        const response = await fetch("/api/admin/settings/booking-appearance", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...appearanceCheck.data,
            ...appearance.overrides,
          }),
        });
        const body = (await response.json()) as {
          appearance?: Appearance;
          overrides?: BookingColorOverrides;
          error?: string;
        };
        if (!response.ok || !body.appearance || !body.overrides)
          throw new Error(body.error ?? "Spremanje izgleda nije uspjelo.");
        const saved = { value: body.appearance, overrides: body.overrides };
        setAppearance(saved);
        setSavedAppearance(saved);
      }
      if (configDirty) {
        const response = await fetch("/api/admin/settings/booking-widget", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(configCheck.data),
        });
        const body = (await response.json()) as {
          config?: WidgetConfig;
          error?: string;
        };
        if (!response.ok || !body.config)
          throw new Error(body.error ?? "Spremanje prikaza nije uspjelo.");
        setConfig(body.config);
        setSavedConfig(body.config);
      }
      toast.success(
        "Widget je spremljen. Promjene su odmah na vašoj stranici.",
      );
    } catch (caught) {
      toast.error(
        caught instanceof Error ? caught.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const preview = (
    <WidgetSitePreview
      businessSlug={businessSlug}
      businessName={businessName}
      config={config}
      color={config.buttonColor ?? appearance.value.primaryColor}
      appearance={appearance.value}
      defaultDevice={isMobile ? "mobile" : "desktop"}
    />
  );

  const withPreview = (panel: React.ReactNode) => (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:items-start 2xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
      <div className="min-w-0">{panel}</div>
      <aside
        className="order-first min-w-0 xl:sticky xl:top-6 xl:order-last"
        aria-label="Pregled uživo"
      >
        {preview}
      </aside>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-(--breakpoint-2xl) space-y-6 pb-12">
      <PageHeader
        destination="widget"
        description="Izgled forme, način prikaza na vašoj web stranici i kod za instalaciju, na jednom mjestu. Pregled desno prikazuje pravi widget."
      />

      {locations.length === 0 && (
        <div className="rounded-xl border border-dashed p-4 text-sm">
          <p className="font-medium">Nema lokacije s online rezervacijama</p>
          <p className="mt-1 text-muted-foreground">
            Uključite online rezervacije barem za jednu aktivnu lokaciju u
            Postavke → Lokacije.
          </p>
        </div>
      )}

      <Tabs
        value={tab}
        onValueChange={(next) => changeTab(next as WidgetTab)}
        className="gap-6"
      >
        <TabsList className="h-11! w-full sm:w-fit">
          {WIDGET_TABS.map((key) => {
            const Icon = TAB_LABELS[key].icon;
            return (
              <TabsTrigger
                key={key}
                value={key}
                className="px-3 active:scale-[0.97]"
              >
                <Icon aria-hidden="true" />
                {TAB_LABELS[key].label}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {tab !== "instalacija" &&
        // One grid for both tabs, so the preview stays loaded between them.
        withPreview(
          tab === "izgled" ? (
            <AppearancePanel
              value={appearance.value}
              overrides={appearance.overrides}
              identityDefaults={identityDefaults}
              identityPath={identityPath}
              onChange={(value, overrides) =>
                setAppearance({ value, overrides })
              }
            />
          ) : (
            <DisplayPanel
              value={config}
              onChange={setConfig}
              locations={locations}
              primaryColor={appearance.value.primaryColor}
            />
          ),
        )}
      {tab === "instalacija" && (
        <InstallPanel
          snippet={widgetInstallSnippet(appOrigin, businessSlug)}
          mode={savedConfig.mode}
          seen={seen}
          hasLocations={locations.length > 0}
          unsaved={appearanceDirty || configDirty}
        />
      )}

      <SettingsSaveBar
        changes={Number(appearanceDirty) + Number(configDirty)}
        details={[
          ...(appearanceDirty ? ["Izgled forme"] : []),
          ...(configDirty ? ["Prikaz"] : []),
        ]}
        saving={saving}
        error={error}
        onSave={() => void save()}
        onReset={() => {
          setAppearance(savedAppearance);
          setConfig(savedConfig);
        }}
      />
    </div>
  );
}
