import Image from "next/image";
import Link from "next/link";
import { PortalHeader } from "~/components/portal/portal-header";

export default function ProfileNotFound() {
  return (
    <>
      <PortalHeader />
      <main className="container flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <Image
          src="/assets/sloth-poses/sloth-waving.png"
          alt=""
          width={160}
          height={160}
          className="h-32 w-32 object-contain sm:h-40 sm:w-40"
        />
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45">
          Greška 404
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-sloth-ink sm:text-4xl">
          Ovaj salon ne možemo pronaći
        </h1>
        <p className="mt-3 max-w-md text-sm text-sloth-ink/60">
          Poveznica je možda zastarjela, ili salon trenutno ne prima online
          rezervacije. Pogledajte ostale salone u blizini.
        </p>
        <Link
          href="/istrazi"
          className="mt-8 inline-flex h-12 items-center rounded-full bg-sloth-ink px-8 text-sm font-semibold text-sloth-cream transition-colors hover:bg-sloth-clay focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2"
        >
          Natrag na istraživanje
        </Link>
      </main>
    </>
  );
}
