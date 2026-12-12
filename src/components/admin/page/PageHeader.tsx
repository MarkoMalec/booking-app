import type { ReactNode } from "react";
import { destinationById, destinationEyebrow } from "~/lib/admin/navigation";

/**
 * The one page header: eyebrow, title, one sentence, actions.
 *
 * Title and eyebrow come from the navigation registry, so the h1 always reads
 * exactly like the sidebar entry. Put at most one primary button in `actions`.
 */
export function PageHeader({
  destination,
  eyebrow,
  title,
  description,
  actions,
}: {
  /** Registry id; supplies the default title and eyebrow. */
  destination?: string;
  eyebrow?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  const match = destination ? destinationById(destination) : null;
  const heading = title ?? match?.page.label;
  const kicker =
    eyebrow ?? (match ? destinationEyebrow(match.destination) : null);

  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && (
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {kicker}
          </p>
        )}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          {heading}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
