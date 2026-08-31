import { AlertTriangle, Ban, Clock, Info, MailWarning } from "lucide-react";
import { getUsageSummary, type LimitKind } from "~/lib/billing/access";
import { prisma } from "~/lib/prisma";
import { ResendVerificationButton } from "./ResendVerificationButton";

/** "još 12 dana" / "istječe danas" — never a bare timestamp. */
function trialDaysLeft(endsAt: Date | null): string {
  if (!endsAt) return "istječe uskoro";
  const days = Math.ceil(
    (endsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000),
  );
  if (days <= 0) return "istječe danas";
  if (days === 1) return "još 1 dan";
  return `još ${days} dana`;
}

const USAGE_LABELS: Record<LimitKind, string> = {
  locations: "lokacije",
  workers: "djelatnici",
  services: "usluge",
  appointments: "termini",
};

function Banner({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "info" | "warning" | "danger";
  icon: typeof Info;
  title: string;
  children?: React.ReactNode;
}) {
  const tones = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    danger: "border-red-200 bg-red-50 text-red-900",
  } as const;

  return (
    <div className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * Tells an owner exactly what their plan currently allows.
 *
 * Renders nothing for a healthy, verified, paying business, so the dashboard
 * stays clean once someone has been activated.
 */
export async function PlanStatusBanner({
  businessId,
  userId,
}: {
  businessId: string;
  userId: string;
}) {
  const [{ entitlements, usage }, user] = await Promise.all([
    getUsageSummary(businessId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { emailVerified: true },
    }),
  ]);

  const capped = (Object.keys(usage) as LimitKind[]).filter(
    (kind) => usage[kind].limit !== null,
  );

  const banners: React.ReactNode[] = [];

  if (entitlements.isReadOnly) {
    banners.push(
      <Banner
        key="read-only"
        tone="danger"
        icon={Ban}
        title="Pretplata nije aktivna — izmjene su onemogućene"
      >
        <p className="mt-1 opacity-90">
          Svi podaci su i dalje vidljivi, ali spremanje promjena, javne
          rezervacije i e-mail obavijesti su isključeni. Javite nam se za
          ponovnu aktivaciju.
        </p>
      </Banner>,
    );
  } else if (entitlements.isTrial) {
    banners.push(
      <Banner
        key="trial"
        tone="info"
        icon={Clock}
        title={`Probno razdoblje — ${trialDaysLeft(entitlements.trialEndsAt)}`}
      >
        <p className="mt-1 opacity-90">
          Sve mogućnosti su uključene, uključujući javne rezervacije i e-mail
          obavijesti. Nakon isteka račun se vraća na demo dok ne aktivirate
          pretplatu — podaci ostaju netaknuti.
        </p>
      </Banner>,
    );
  } else if (entitlements.isDemo) {
    banners.push(
      <Banner
        key="demo"
        tone="warning"
        icon={Info}
        title="Demo račun — isprobajte sve, bez stvarnog rada"
      >
        <p className="mt-1 opacity-90">
          Cijelo sučelje je otvoreno, ali javne rezervacije klijenata i e-mail
          obavijesti su isključeni dok pretplata nije aktivirana.
        </p>
        {capped.length ? (
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {capped.map((kind) => (
              <li key={kind}>
                <span className="opacity-70">{USAGE_LABELS[kind]}: </span>
                <span className="font-medium">
                  {usage[kind].used} / {usage[kind].limit}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Banner>,
    );
  } else if (entitlements.isPastDue) {
    banners.push(
      <Banner
        key="past-due"
        tone="warning"
        icon={AlertTriangle}
        title="Plaćanje kasni"
      >
        <p className="mt-1 opacity-90">
          Sve radi normalno, ali podmirite pretplatu kako biste izbjegli
          zaustavljanje računa.
        </p>
      </Banner>,
    );
  }

  if (!user?.emailVerified) {
    banners.push(
      <Banner
        key="unverified"
        tone="info"
        icon={MailWarning}
        title="Email adresa nije potvrđena"
      >
        <p className="mt-1 opacity-90">
          Provjerite sandučić i otvorite poveznicu koju smo poslali pri
          registraciji. Potvrda je potrebna prije aktivacije pretplate.
        </p>
        <ResendVerificationButton />
      </Banner>,
    );
  }

  if (!banners.length) return null;

  return <div className="space-y-2">{banners}</div>;
}
