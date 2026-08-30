import { type Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { consumeEmailVerificationToken } from "~/lib/auth/verification";
import { Button } from "~/components/ui/button";

export const metadata: Metadata = {
  title: "Potvrda računa",
};

export const dynamic = "force-dynamic";

const OUTCOMES = {
  VERIFIED: {
    ok: true,
    title: "Email adresa je potvrđena",
    body: "Hvala. Sada vas možemo kontaktirati kada zatreba.",
  },
  ALREADY: {
    ok: true,
    title: "Adresa je već potvrđena",
    body: "Nema više ništa za napraviti.",
  },
  EXPIRED: {
    ok: false,
    title: "Poveznica je istekla",
    body: "Poveznica vrijedi 24 sata. Zatražite novu iz svog dashboarda.",
  },
  INVALID: {
    ok: false,
    title: "Poveznica nije ispravna",
    body: "Provjerite jeste li otvorili cijelu poveznicu iz emaila.",
  },
} as const;

export default async function VerifyAccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const raw = query.token;
  const token = Array.isArray(raw) ? raw[0] : raw;

  const outcome = !token
    ? OUTCOMES.INVALID
    : await (async () => {
        const result = await consumeEmailVerificationToken(token);
        if (!result.ok) return OUTCOMES[result.reason];
        return result.alreadyVerified ? OUTCOMES.ALREADY : OUTCOMES.VERIFIED;
      })();

  const Icon = outcome.ok ? CheckCircle2 : XCircle;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-lg border bg-white p-8 text-center shadow-lg">
        <Icon
          className={`mx-auto h-12 w-12 ${outcome.ok ? "text-emerald-500" : "text-destructive"}`}
        />
        <h1 className="mt-4 text-xl font-semibold">{outcome.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{outcome.body}</p>
        <Button asChild className="mt-6 w-full text-white">
          <Link href="/admin">Nastavi u aplikaciju</Link>
        </Button>
      </div>
    </main>
  );
}
