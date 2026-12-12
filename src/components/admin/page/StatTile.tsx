import type { ReactNode } from "react";
import { Card } from "~/components/ui/card";

/** One number that changes what you do next: label, value, optional hint. */
export function StatTile({
  label,
  value,
  hint,
  children,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  /** Extra visual under the value, e.g. a progress bar. */
  children?: ReactNode;
}) {
  return (
    <Card className="px-5 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-3xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {children && <div className="mt-2.5">{children}</div>}
    </Card>
  );
}
