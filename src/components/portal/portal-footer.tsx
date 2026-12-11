import Link from "next/link";

export function PortalFooter() {
  return (
    <footer className="mt-24 border-t border-sloth-ink/10">
      <div className="container flex flex-col gap-6 py-10 text-sm text-sloth-ink/55 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-semibold tracking-[-0.04em] text-sloth-ink">
            sloth<span className="text-sloth-clay">.</span>
          </span>
          <span className="hidden h-4 w-px bg-sloth-ink/15 sm:block" aria-hidden="true" />
          <p>Termini bez čekanja na liniji.</p>
        </div>
        <nav aria-label="Podnožje portala" className="flex flex-wrap gap-x-6 gap-y-2 font-medium">
          <Link href="/istrazi" className="transition-colors hover:text-sloth-ink">
            Istraži
          </Link>
          <Link href="/" className="transition-colors hover:text-sloth-ink">
            Za salone
          </Link>
          <Link href="/registracija" className="transition-colors hover:text-sloth-ink">
            Dodaj svoj salon
          </Link>
          <Link href="/prijava" className="transition-colors hover:text-sloth-ink">
            Prijava
          </Link>
        </nav>
      </div>
    </footer>
  );
}
