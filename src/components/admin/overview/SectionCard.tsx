import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "~/components/ui/card";
import { cn } from "~/lib/utils";

/**
 * The frame for every overview panel: a title, a link out or a count on the
 * right, then the content. `flush` lets a row list run edge to edge.
 */
export function SectionCard({
  title,
  link,
  meta,
  flush = false,
  children,
}: {
  title: string;
  link?: { label: string; href: string };
  meta?: ReactNode;
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div
        className={cn(
          "flex items-center justify-between gap-3 px-5 pt-4",
          flush ? "border-b pb-4" : "pb-3",
        )}
      >
        <h2 className="text-base font-semibold">{title}</h2>
        {link ? (
          <Link
            href={link.href}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {link.label} ›
          </Link>
        ) : (
          meta && <span className="text-xs text-muted-foreground">{meta}</span>
        )}
      </div>
      <div className={cn(!flush && "px-5 pb-4")}>{children}</div>
    </Card>
  );
}

export function EmptyPanel({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="px-5 py-8 text-center">
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
