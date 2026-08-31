import Link from "next/link";
import {
  BriefcaseBusiness,
  CalendarClock,
  CalendarRange,
  Code2,
  Hourglass,
  KeyRound,
  Mail,
  MapPinned,
  Palette,
  Scissors,
  Sparkles,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS, type Permission } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { adminPath } from "~/lib/admin/routes";
import { SetupWizardToggle } from "~/components/setup-wizard/SetupWizardToggle";
import { SETUP_WIZARD_PATH } from "~/lib/setup-wizard/paths";
import { getSetupWizardSummary } from "~/lib/setup-wizard/status";

type SettingsSection = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  access: "OWNER" | Permission;
};

const groups: Array<{ title: string; sections: SettingsSection[] }> = [
  {
    title: "Online rezervacije",
    sections: [
      {
        title: "Izgled booking forme",
        description: "Boje, obrubi, tipografija i prikaz javne rezervacije.",
        href: "postavke/booking",
        icon: Palette,
        access: "OWNER",
      },
      {
        title: "Lista čekanja",
        description:
          "Uključivanje, način obavještavanja i rok za odgovor po lokaciji.",
        href: "postavke/poslovanje/raspored#lista-cekanja",
        icon: Hourglass,
        access: PERMISSIONS.LOCATION_SETTINGS_MANAGE,
      },
      {
        title: "Instalacija booking widgeta",
        description:
          "Podesite prikaz i kopirajte gotov kod za WordPress ili web stranicu.",
        href: "postavke/widget",
        icon: Code2,
        access: "OWNER",
      },
    ],
  },
  {
    title: "Poslovanje",
    sections: [
      {
        title: "Podaci o poslovanju",
        description: "Naziv, pravni podaci, kontakt, adresa i valuta.",
        href: "postavke/poslovanje",
        icon: BriefcaseBusiness,
        access: "OWNER",
      },
      {
        title: "Identitet",
        description: "Boje brenda, tipografija i logotip za sve poruke.",
        href: "postavke/poslovanje/identitet",
        icon: Sparkles,
        access: "OWNER",
      },
      {
        title: "E-mail predlošci",
        description:
          "Izgled potvrde, izmjene, otkazivanja i podsjetnika na termin.",
        href: "postavke/poslovanje/email-predlosci",
        icon: Mail,
        access: "OWNER",
      },
      {
        title: "Lokacije",
        description: "Fizičke lokacije, kontaktni podaci i javne rezervacije.",
        href: "lokacije",
        icon: MapPinned,
        access: PERMISSIONS.LOCATION_SETTINGS_MANAGE,
      },
      {
        title: "Usluge i kategorije",
        description: "Katalog, cijene, trajanje i dostupnost po lokaciji.",
        href: "postavke/poslovanje/usluge",
        icon: Scissors,
        access: PERMISSIONS.SERVICES_MANAGE,
      },
      {
        title: "Radno vrijeme i dostupnost",
        description:
          "Radno vrijeme, pravila rezervacija i zatvaranja lokacije.",
        href: "postavke/poslovanje/raspored",
        icon: CalendarClock,
        access: PERMISSIONS.LOCATION_SETTINGS_MANAGE,
      },
    ],
  },
  {
    title: "Tim i ovlasti",
    sections: [
      {
        title: "Planer smjena",
        description:
          "Predlošci smjena, drag-and-drop raspoređivanje i ponavljajući obrasci.",
        href: "smjene",
        icon: CalendarRange,
        access: PERMISSIONS.SCHEDULES_MANAGE,
      },
      {
        title: "Postavke djelatnika",
        description:
          "Profili, usluge, individualno trajanje i rasporedi djelatnika.",
        href: "djelatnici",
        icon: UsersRound,
        access: PERMISSIONS.WORKERS_VIEW,
      },
      {
        title: "Uloge i ovlasti",
        description:
          "Tko što smije vidjeti i mijenjati, po lokaciji i po članu tima.",
        href: "ovlasti",
        icon: KeyRound,
        access: PERMISSIONS.PERMISSIONS_MANAGE,
      },
    ],
  },
];

export default async function SettingsPage() {
  const context = await getDashboardPageContext();
  const wizard = await getSetupWizardSummary(context);
  const scopedAdminPath = (path: string) =>
    adminPath(
      context.business.slug,
      context.activeLocation?.slug ?? "all",
      path,
    );
  const isOwner = context.actor.businessRole === "OWNER";
  const hasAtAnyLocation = (permission: Permission) =>
    context.locations.some((location) =>
      hasPermission(context.actor, permission, {
        businessId: context.business.id,
        locationId: location.id,
      }),
    );
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      sections: group.sections.filter(
        (section) =>
          isOwner ||
          (section.access !== "OWNER" && hasAtAnyLocation(section.access)),
      ),
    }))
    .filter((group) => group.sections.length > 0);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 pb-12">
      <div>
        <p className="text-sm font-medium text-primary">Postavke</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Sve postavke na jednom mjestu
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Prikazane su samo postavke koje smijete uređivati. Postavke cijelog
          poslovanja i pojedine lokacije jasno su odvojene.
        </p>
      </div>

      {wizard && (
        <SetupWizardToggle
          active={wizard.active}
          completed={wizard.state.completedAt !== null}
          href={scopedAdminPath(SETUP_WIZARD_PATH)}
        />
      )}

      {visibleGroups.length > 0 ? (
        visibleGroups.map((group) => (
          <section key={group.title} className="space-y-3">
            <h2 className="text-lg font-semibold">{group.title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {group.sections.map((section) => (
                <Link
                  key={section.href}
                  href={scopedAdminPath(section.href)}
                  className="group"
                >
                  <Card className="h-full transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                    <CardHeader className="flex-row items-start gap-3">
                      <div className="rounded-lg bg-primary/10 p-2 text-primary">
                        <section.icon className="size-5" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">
                          {section.title}
                        </CardTitle>
                        <CardDescription className="mt-1 leading-relaxed">
                          {section.description}
                        </CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="text-sm font-medium text-primary">
                      Otvori →
                    </CardContent>
                  </Card>
                </Link>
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
