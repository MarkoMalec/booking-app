"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { cn } from "~/lib/utils";

export function ShareButton({
  title,
  className,
}: {
  title: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flash = () => {
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      flash();
    } catch {
      window.prompt("Kopirajte poveznicu", url);
    }
  };

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={share}
        aria-label="Podijeli profil"
        className={cn(
          "grid h-12 w-12 place-items-center rounded-full bg-white text-sloth-ink ring-1 ring-sloth-ink/10 transition-colors hover:bg-sloth-ink hover:text-sloth-cream focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay",
          className,
        )}
      >
        {copied ? (
          <Check className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Share2 className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
      <span
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-none absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-sloth-ink px-3 py-1.5 text-xs font-medium text-sloth-cream shadow-lg transition-opacity motion-reduce:transition-none",
          copied ? "opacity-100" : "opacity-0",
        )}
      >
        {copied ? "Poveznica kopirana" : ""}
      </span>
    </span>
  );
}
