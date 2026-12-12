"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "~/lib/utils";

/**
 * A native horizontal scroller with snap points and arrow controls.
 *
 * Touch and trackpads scroll it directly; the arrows page by the visible
 * width and disable themselves at either end. Content-agnostic: pass any
 * fixed-width children (`shrink-0 snap-start`).
 */
export function Carousel({
  children,
  label,
  header,
  className,
}: {
  children: ReactNode;
  label: string;
  /** Rendered left of the arrows, e.g. a section title. */
  header?: ReactNode;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setEdges({
      start: track.scrollLeft <= 4,
      end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure, children]);

  const page = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({
      left: direction * Math.max(track.clientWidth * 0.85, 240),
      behavior: reduce ? "auto" : "smooth",
    });
  };

  const scrollable = !(edges.start && edges.end);

  return (
    <div className={className}>
      <div className="container flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">{header}</div>
        {scrollable && (
          <div className="hidden shrink-0 gap-2 sm:flex">
            {([-1, 1] as const).map((direction) => {
              const disabled = direction === -1 ? edges.start : edges.end;
              const Icon = direction === -1 ? ArrowLeft : ArrowRight;
              return (
                <button
                  key={direction}
                  type="button"
                  onClick={() => page(direction)}
                  disabled={disabled}
                  aria-label={direction === -1 ? "Prethodno" : "Sljedeće"}
                  className="grid h-11 w-11 place-items-center rounded-full border border-sloth-ink/15 bg-white/70 text-sloth-ink transition-all hover:-translate-y-0.5 hover:border-sloth-ink hover:bg-sloth-ink hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay disabled:pointer-events-none disabled:opacity-30"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div
        ref={trackRef}
        onScroll={measure}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={-1}
        className={cn(
          "portal-scroller portal-bleed mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-6 pt-1 sm:gap-5",
        )}
      >
        {children}
      </div>
    </div>
  );
}
