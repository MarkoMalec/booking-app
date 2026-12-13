import { type Metadata } from "next";
import Link from "next/link";
import { AcceptInvitationForm } from "~/components/auth/AcceptInvitationForm";
import { AuthShell, authLinkClass } from "~/components/auth/auth-ui";
import { SignOutToContinue } from "~/components/auth/SignOutToContinue";
import { getWorkerInvitationByToken } from "~/lib/workers/invitations";
import { auth } from "~/server/auth";

export const metadata: Metadata = { title: "Pozivnica" };
export const dynamic = "force-dynamic";

const UNAVAILABLE = {
  invalid: {
    title: "Pozivnica nije pronađena",
    body: "Provjerite jeste li otvorili cijelu poveznicu iz e-maila ili zatražite novu pozivnicu.",
  },
  expired: {
    title: "Pozivnica je istekla",
    body: "Pozivnice vrijede 7 dana. Zamolite osobu koja vas je pozvala da je pošalje ponovno.",
  },
  revoked: {
    title: "Pozivnica je povučena",
    body: "Zamolite osobu koja vas je pozvala za novu pozivnicu.",
  },
  accepted: {
    title: "Pozivnica je već iskorištena",
    body: "Vaš račun je otvoren. Prijavite se kako biste nastavili.",
  },
} as const;

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [invitation, session] = await Promise.all([
    getWorkerInvitationByToken(token),
    auth(),
  ]);

  const shell = {
    eyebrow: "Pozivnica za tim",
    panelTitle: invitation
      ? `Dobro došli u tim ${invitation.businessName}.`
      : "Dobro došli u Sloth.",
    panelPoints: [
      "Svoj raspored i termine vidite na jednom mjestu",
      "Bez kartice i bez instalacije",
      "Lozinku birate sami",
    ],
  };

  if (invitation?.status !== "valid") {
    const copy = UNAVAILABLE[invitation?.status ?? "invalid"];
    return (
      <AuthShell {...shell}>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.045em] text-[#183126]">
          {copy.title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#183126]/55">
          {copy.body}
        </p>
        <p className="mt-6 text-sm text-[#183126]/55">
          <Link href={session ? "/admin" : "/prijava"} className={authLinkClass}>
            {session ? "Nastavi u aplikaciju" : "Idi na prijavu"}
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell {...shell}>
      <div>
        <p className="text-[0.68rem] font-medium uppercase tracking-[0.22em] text-[#d86f3d]">
          {invitation.location.name}
        </p>
        <h1 className="mt-2 text-[1.75rem] font-semibold leading-tight tracking-[-0.045em] text-[#183126]">
          Pridružite se timu {invitation.businessName}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#183126]/55">
          {invitation.inviterName
            ? `${invitation.inviterName} vas poziva u tim. `
            : ""}
          Postavite lozinku i odmah ste unutra.
        </p>
      </div>
      {session?.user ? (
        <SignOutToContinue
          invitedEmail={invitation.email}
          currentEmail={session.user.email ?? ""}
        />
      ) : (
        <AcceptInvitationForm
          token={token}
          email={invitation.email}
          defaultName={invitation.name ?? ""}
        />
      )}
    </AuthShell>
  );
}
