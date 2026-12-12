"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "~/lib/utils";

/**
 * Text clamped to a few lines with a "Više"/"Manje" toggle that only appears
 * when the text actually overflows.
 */
export function ClampedText({
  text,
  lines = 2,
  className,
}: {
  text: string;
  lines?: 2 | 3;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || expanded) return;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className={className}>
      <p
        ref={ref}
        className={cn(
          "whitespace-pre-line wrap-break-word",
          !expanded && (lines === 2 ? "line-clamp-2" : "line-clamp-3"),
        )}
      >
        {text}
      </p>
      {(overflows || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-1 rounded text-xs font-semibold text-sloth-clay underline-offset-2 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sloth-clay"
        >
          {expanded ? "Manje" : "Više"}
        </button>
      )}
    </div>
  );
}
