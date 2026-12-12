"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "~/components/ui/dialog";

/**
 * A real page shown over the page that linked to it.
 *
 * Used by intercepting routes: the list or form underneath stays mounted, so
 * an unsaved draft behind the dialog survives the detour and closing is a
 * `back()` rather than a fresh load of where you were. Opening the same URL
 * directly — a bookmark, a new tab, a reload — bypasses the interception and
 * renders the full page, which is why the header still offers that link.
 *
 * The close button is ours rather than the one `DialogContent` provides: that
 * one is absolutely positioned against the scroll container, so on a long
 * screen it scrolls out of reach, and it sits below this header's stacking
 * context anyway. Hidden here, reinstated in the bar that stays put.
 */
export function RouteModal({
  title,
  description,
  fullPageHref,
  children,
}: {
  title: string;
  description?: string;
  fullPageHref: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) router.back();
      }}
    >
      <DialogContent className="max-h-[90svh] w-[min(56rem,calc(100vw-2rem))] max-w-none overflow-y-auto p-0 sm:max-w-none [&>button]:hidden">
        <div className="sticky top-0 z-10 flex items-start gap-3 border-b bg-background/95 p-5 backdrop-blur-sm supports-backdrop-filter:bg-background/80">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
            {description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <Link
            href={fullPageHref}
            className="mt-1 hidden shrink-0 items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground sm:flex"
          >
            <ExternalLink className="size-4" />
            Cijela stranica
          </Link>
          <DialogClose className="mt-0.5 shrink-0 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-5" />
            <span className="sr-only">Zatvori</span>
          </DialogClose>
        </div>
        <div className="p-5 pt-4">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
