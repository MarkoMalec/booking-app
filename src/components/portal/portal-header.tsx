import Image from "next/image";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { cn } from "~/lib/utils";
import { PortalSearchBar } from "./search-bar";

/**
 * Portal chrome. `withSearch` adds the compact search pill — on for inner
 * pages, off on the portal home where the hero already carries the big one.
 * Needs a `PortalSearchProvider` above it when `withSearch` is on.
 */
export function PortalHeader({
  withSearch = false,
  className,
}: {
  withSearch?: boolean;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b border-transparent bg-sloth-cream/80 backdrop-blur-md supports-[backdrop-filter]:bg-sloth-cream/70",
        withSearch && "border-sloth-ink/[0.06]",
        className,
      )}
    >
      <nav className="container flex h-16 items-center gap-3 sm:gap-6">
        <Link
          href="/istrazi"
          aria-label="sloth. — istraži salone"
          className="flex shrink-0 items-center gap-2 text-2xl font-semibold tracking-[-0.04em] text-sloth-ink"
        >
          <Image src="/assets/logo/sloth-3-black.svg" alt="" width={34} height={36} priority />
          sloth<span className="text-sloth-clay">.</span>
        </Link>
        {withSearch ? (
          <PortalSearchBar variant="compact" className="min-w-0 max-w-xl flex-1" />
        ) : (
          <div className="flex-1" />
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="hidden whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium text-sloth-ink/70 transition-colors hover:bg-white/60 hover:text-sloth-ink md:inline-flex"
          >
            Za salone
          </Link>
          <Link
            href="/prijava"
            aria-label="Prijava"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2.5 text-sm font-medium text-sloth-ink transition-colors hover:bg-white/60 sm:px-4"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Prijava</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
