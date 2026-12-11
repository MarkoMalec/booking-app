import { LogIn } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export const Header = () => {
  return (
    <header className="fixed inset-x-0 top-0 z-20 w-full py-3 backdrop-blur-sm">
      <nav className="container flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="Booking početna stranica"
          className="flex shrink-0 items-center gap-2 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl"
        >
          <Image src="/assets/logo/sloth-3-black.svg" alt="" width={38} height={40} priority />
          <span>sloth<span className="text-[#d86f3d]">.</span></span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            href="/prijava"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium text-[#183126] transition-colors hover:bg-white/50"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Prijava
          </Link>
          <Link
            href="/registracija"
            className="hidden whitespace-nowrap rounded-full bg-[#183126] px-5 py-2.5 text-sm font-medium text-white transition-transform hover:-translate-y-0.5 sm:inline-flex"
          >
            Postani korisnik
          </Link>
        </div>
      </nav>
    </header>
  );
};
