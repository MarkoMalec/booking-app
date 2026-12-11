import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { navCapabilities } from "~/lib/admin/capabilities";
import { visibleNavGroups } from "~/lib/admin/navigation";
import { SetupWizardToggle } from "~/components/setup-wizard/SetupWizardToggle";
import { SETUP_WIZARD_PATH } from "~/lib/setup-wizard/paths";
import { getSetupWizardSummary } from "~/lib/setup-wizard/status";

/**
 * The map of everything configurable, for people who would rather browse than
 * search. Same registry as the sidebar and the palette, so it can never again
 * point at a screen that has moved — sub-pages are listed under their parent
 * instead of hidden behind an anchor.
 */
export default async function SettingsPage() {
  const context = await getDashboardPageContext();
  const wizard = await getSetupWizardSummary(context);
  const scopedAdminPath = (path: string) =>
    adminPath(
      context.business.slug,
      context.activeLocation?.slug ?? "all",
      path,
    );
  const capabilities = navCapabilities(context);

  // Daily work is not a setting, and a card linking to this very page is
  // noise, so both are dropped from the hub.
  const groups = visibleNavGroups(capabilities)
    .filter((group) => group.id !== "rad")
    .map((group) => ({
      ...group,
      destinations: group.destinations.filter(
        (destination) => destination.id !== "all-settings",
      ),
    }))
    .filter((group) => group.destinations.length > 0);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 pb-12">
      <div>
        <p className="text-sm font-medium text-primary">Postavke</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Sve postavke na jednom mjestu
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Prikazane su samo postavke koje smijete uređivati. Postavke cijelog
          poslovanja i pojedine lokacije jasno su odvojene. Sve je i pretraživo
          tipkom{" "}
          <kbd className="rounded border bg-muted px-1.5 py-0.5 text-xs font-medium">
            ⌘K
          </kbd>
          .
        </p>
      </div>

      {wizard && (
        <SetupWizardToggle
          active={wizard.active}
          completed={wizard.state.completedAt !== null}
          href={scopedAdminPath(SETUP_WIZARD_PATH)}
        />
      )}

      {groups.length > 0 ? (
        groups.map((group) => (
          <section key={group.id} className="space-y-3">
            <h2 className="text-lg font-semibold">{group.label}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {group.destinations.map((destination) => (
                <Card
                  key={destination.id}
                  className="relative flex h-full flex-col transition hover:border-primary/40 hover:shadow-md"
                >
                  <CardHeader className="flex-row items-start gap-3 space-y-0">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <destination.icon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-lg">
                        <Link
                          href={scopedAdminPath(destination.path)}
                          // Stretched so the whole card is the target, while
                          // the sub-page links below stay individually
                          // clickable above it.
                          className="after:absolute after:inset-0 after:content-['']"
                        >
                          {destination.label}
                        </Link>
                      </CardTitle>
                      <CardDescription className="mt-1 leading-relaxed">
                        {destination.description}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="mt-auto">
                    {destination.children?.length ? (
                      <div className="relative z-10 flex flex-wrap gap-1.5">
                        {destination.children.map((child) => (
                          <Link
                            key={child.id}
                            href={scopedAdminPath(child.path)}
                            className="rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:border-primary/50 hover:bg-primary/5 hover:text-foreground"
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                        Otvori <ArrowRight className="size-4" />
                      </span>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        ))
      ) : (
        <Card className="border-dashed">
          <CardContent className="p-8 text-center text-muted-foreground">
            Trenutačno nemate postavke koje možete mijenjati.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
